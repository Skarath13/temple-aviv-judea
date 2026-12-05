// Client-side interaction motion: button press, copy-address toast and the
// Saturday schedule status. Motion and NumberFlow both honor reduced motion.
import { press } from 'motion';
import { animate } from 'motion/mini';
import 'number-flow';
import type NumberFlow from 'number-flow';
import { shabbatStatus, splitMinutes } from './shabbat-status.mjs';

const root = document.documentElement;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const motionAllowed = () => !reducedMotion.matches && !root.classList.contains('tina-preview');
const spring = { type: 'spring', stiffness: 520, damping: 30 } as const;

// 1. Buttons give under the finger and spring back.
press('.button, .paypal-give-button', (element) => {
  if (!motionAllowed()) return;
  animate(element, { scale: 0.97 }, spring);
  return () => animate(element, { scale: 1 }, spring);
});

// 7. The headline intro plays once per browser session.
if (document.querySelector('.home-hero')) {
  try {
    sessionStorage.setItem('taj-hero-seen', '1');
  } catch {}
}

// 15. Copy address, confirmed by a toast.
const showToast = (message: string) => {
  const region = document.querySelector<HTMLElement>('.toast-region');
  if (!region) return;
  region.replaceChildren();
  const toast = document.createElement('p');
  toast.className = 'toast';
  const icon = document.querySelector<HTMLTemplateElement>('#toast-check-icon');
  if (icon) toast.appendChild(icon.content.cloneNode(true));
  toast.appendChild(document.createTextNode(message));
  region.appendChild(toast);
  const animated = motionAllowed();
  if (animated) animate(toast, { opacity: [0, 1], translate: ['0 12px', '0 0'], scale: [0.96, 1] }, spring);
  window.setTimeout(async () => {
    if (animated) await animate(toast, { opacity: 0, translate: '0 8px' }, { duration: 0.2, ease: 'easeIn' });
    toast.remove();
  }, 2400);
};

const copyText = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

document.addEventListener('click', async (event) => {
  const button = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-copy-text]') : null;
  const text = button?.dataset.copyText;
  if (!text) return;
  showToast((await copyText(text)) ? 'Address copied' : `Copy failed. The address is ${text}`);
});

// 14. Saturday schedule: a Next/Now chip and a countdown in Pacific time.
type StatusParts = { label: HTMLSpanElement; flows: Record<string, NumberFlow> };
const statusParts = new WeakMap<HTMLElement, StatusParts>();

const partsFor = (status: HTMLElement) => {
  let parts = statusParts.get(status);
  if (!parts) {
    parts = { label: document.createElement('span'), flows: {} };
    statusParts.set(status, parts);
  }
  return parts;
};

const renderStatus = (status: HTMLElement, result: NonNullable<ReturnType<typeof shabbatStatus>>) => {
  const { label, flows } = partsFor(status);
  if (result.state === 'now') {
    label.textContent = `On now: ${result.label}`;
    if (status.childElementCount !== 1 || status.firstElementChild !== label) status.replaceChildren(label);
    return;
  }
  label.textContent = `${result.label} in`;
  const { days, hours, minutes } = splitMinutes(result.minutesUntil);
  const units: Array<[string, number, string]> = [
    ['days', days, days === 1 ? ' day' : ' days'],
    ['hours', hours, ' hr'],
    ['minutes', minutes, ' min'],
  ];
  const shown = units.filter(([unit, value]) => value > 0 || unit === 'minutes' || (unit === 'hours' && days > 0));
  const elements = shown.map(([unit, , suffix]) => {
    flows[unit] ??= document.createElement('number-flow');
    flows[unit].numberSuffix = suffix;
    return flows[unit];
  });
  // Reuse the same elements so NumberFlow animates only the digits that change.
  const wanted = [label, ...elements];
  if (wanted.some((element, index) => status.children[index] !== element) || status.childElementCount !== wanted.length) {
    status.replaceChildren(...wanted);
  }
  shown.forEach(([, value], index) => elements[index].update(value));
};

const placeChip = (schedule: HTMLElement, items: HTMLElement[], index: number, state: 'now' | 'next') => {
  let chip = schedule.querySelector<HTMLElement>('.schedule-chip');
  const target = items[index]?.querySelector<HTMLElement>('strong');
  if (!target) return chip?.remove();
  const before = chip?.isConnected ? chip.getBoundingClientRect() : null;
  if (!chip) {
    chip = document.createElement('span');
    chip.className = 'schedule-chip';
  }
  chip.textContent = state === 'now' ? 'Now' : 'Next';
  if (chip.parentElement !== target.parentElement || chip.previousElementSibling !== target) target.parentElement?.insertBefore(chip, target.nextSibling);
  if (before && motionAllowed()) {
    const after = chip.getBoundingClientRect();
    const dx = before.left - after.left;
    const dy = before.top - after.top;
    if (dx || dy) animate(chip, { translate: [`${dx}px ${dy}px`, '0 0'] }, spring);
  }
};

const refreshSchedules = () => {
  document.querySelectorAll<HTMLElement>('[data-schedule]').forEach((schedule) => {
    const items = [...schedule.querySelectorAll<HTMLElement>('[data-schedule-item]')];
    const status =
      schedule.querySelector<HTMLElement>('[data-schedule-status]') ??
      schedule.parentElement?.querySelector<HTMLElement>('[data-schedule-status]');
    const result = shabbatStatus({
      schedule: items.map((item) => ({ time: item.dataset.scheduleTime, label: item.dataset.scheduleLabel })),
      closes: status?.dataset.closes,
    });
    if (!result) {
      schedule.querySelector('.schedule-chip')?.remove();
      if (status) status.hidden = true;
      return;
    }
    placeChip(schedule, items, result.index, result.state);
    if (status) {
      renderStatus(status, result);
      status.hidden = false;
    }
  });
};

refreshSchedules();
window.setInterval(refreshSchedules, 30_000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') refreshSchedules();
});

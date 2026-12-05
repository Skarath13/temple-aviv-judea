// Works out which Saturday schedule item is on now or next, in Pacific time.
// Wall-clock minutes are used throughout. shortcut: a countdown that spans a
// DST change is off by up to 60 minutes until the change passes; use real
// instants if the countdown ever needs to be exact across that weekend.

const TIME_ZONE = "America/Los_Angeles";
const SATURDAY = 6;
const MINUTES_PER_DAY = 24 * 60;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const parseClock = (text) => {
	const match = /^\s*(\d{1,2}):(\d{2})\s*([AaPp][Mm])?\s*$/.exec(text ?? "");
	if (!match) return null;
	let hours = Number(match[1]);
	const minutes = Number(match[2]);
	const meridiem = match[3]?.toUpperCase();
	if (minutes > 59) return null;
	if (meridiem) {
		if (hours < 1 || hours > 12) return null;
		if (hours === 12) hours = 0;
		if (meridiem === "PM") hours += 12;
	} else if (hours > 23) {
		return null;
	}
	return hours * 60 + minutes;
};

export const pacificClock = (date) => {
	const parts = new Intl.DateTimeFormat("en-US", {
		timeZone: TIME_ZONE,
		weekday: "short",
		hour: "2-digit",
		minute: "2-digit",
		hourCycle: "h23",
	}).formatToParts(date);
	const part = (type) => parts.find((item) => item.type === type)?.value;
	return {
		weekday: WEEKDAYS.indexOf(part("weekday")),
		minutes: Number(part("hour")) * 60 + Number(part("minute")),
	};
};

/**
 * @param {{ now?: Date, schedule: Array<{ time?: string | null, label?: string | null }>, closes?: string | null }} options
 */
export const shabbatStatus = ({ now = new Date(), schedule, closes }) => {
	const items = (schedule ?? [])
		.map((item, index) => ({
			index,
			label: item?.label?.trim() || "",
			start: parseClock(item?.time),
		}))
		.filter((item) => item.start !== null && item.label)
		.sort((a, b) => a.start - b.start);
	if (!items.length) return null;

	const { weekday, minutes } = pacificClock(now);
	if (weekday < 0 || Number.isNaN(minutes)) return null;

	if (weekday === SATURDAY) {
		const closesAt = parseClock(closes);
		const current = items.find((item, position) => {
			const end = items[position + 1]?.start ?? closesAt;
			return end !== null && item.start <= minutes && minutes < end;
		});
		if (current) return { state: "now", index: current.index, label: current.label, minutesUntil: 0 };

		const next = items.find((item) => item.start > minutes);
		if (next) return { state: "next", index: next.index, label: next.label, minutesUntil: next.start - minutes };
	}

	const first = items[0];
	const daysUntil = (SATURDAY - weekday + 7) % 7 || 7;
	return {
		state: "next",
		index: first.index,
		label: first.label,
		minutesUntil: daysUntil * MINUTES_PER_DAY - minutes + first.start,
	};
};

export const splitMinutes = (total) => ({
	days: Math.floor(total / MINUTES_PER_DAY),
	hours: Math.floor((total % MINUTES_PER_DAY) / 60),
	minutes: total % 60,
});

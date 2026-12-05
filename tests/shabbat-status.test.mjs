import assert from "node:assert/strict";
import test from "node:test";
import {
	parseClock,
	shabbatStatus,
	splitMinutes,
} from "../src/lib/shabbat-status.mjs";

const schedule = [
	{ time: "11:00 AM", label: "Shabbat Service" },
	{ time: "1:00 PM", label: "Oneg / Lunch" },
	{ time: "2:30 PM", label: "Rabbi's Corner" },
];
// Pacific Standard Time is UTC-8 in December.
const at = (iso) => new Date(iso);

test("parses 12-hour and 24-hour clock text", () => {
	assert.equal(parseClock("11:00 AM"), 660);
	assert.equal(parseClock("12:15 PM"), 735);
	assert.equal(parseClock("12:05 AM"), 5);
	assert.equal(parseClock("16:00"), 960);
	assert.equal(parseClock("13:00 PM"), null);
	assert.equal(parseClock("soon"), null);
});

test("counts down to the service from a weekday", () => {
	// Wednesday Dec 9 2026, 9:30 AM Pacific.
	const status = shabbatStatus({ now: at("2026-12-09T17:30:00Z"), schedule, closes: "16:00" });
	assert.deepEqual(status, { state: "next", index: 0, label: "Shabbat Service", minutesUntil: 3 * 1440 + 90 });
	assert.deepEqual(splitMinutes(status.minutesUntil), { days: 3, hours: 1, minutes: 30 });
});

test("marks the item that is on now on Saturday", () => {
	// Saturday Dec 12 2026, 1:20 PM Pacific.
	const status = shabbatStatus({ now: at("2026-12-12T21:20:00Z"), schedule, closes: "16:00" });
	assert.deepEqual(status, { state: "now", index: 1, label: "Oneg / Lunch", minutesUntil: 0 });
});

test("the last item runs until public hours close, then points to next week", () => {
	const during = shabbatStatus({ now: at("2026-12-12T23:59:00Z"), schedule, closes: "16:00" });
	assert.equal(during.state, "now");
	assert.equal(during.index, 2);

	// Saturday 4:30 PM Pacific: closed, next service is a week away less 5.5 hours.
	const after = shabbatStatus({ now: at("2026-12-13T00:30:00Z"), schedule, closes: "16:00" });
	assert.deepEqual(after, { state: "next", index: 0, label: "Shabbat Service", minutesUntil: 7 * 1440 - 990 + 660 });
});

test("before the service on Saturday it counts down the same day", () => {
	// Saturday 9:15 AM Pacific.
	const status = shabbatStatus({ now: at("2026-12-12T17:15:00Z"), schedule, closes: "16:00" });
	assert.deepEqual(status, { state: "next", index: 0, label: "Shabbat Service", minutesUntil: 105 });
});

test("without a closing time the last item is never shown as on now", () => {
	const status = shabbatStatus({ now: at("2026-12-12T23:00:00Z"), schedule, closes: null });
	assert.equal(status.state, "next");
	assert.equal(status.index, 0);
});

test("returns null when no schedule item has a readable time", () => {
	assert.equal(shabbatStatus({ schedule: [{ time: "TBA", label: "Service" }] }), null);
	assert.equal(shabbatStatus({ schedule: [] }), null);
});

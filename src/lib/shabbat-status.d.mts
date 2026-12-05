export interface ShabbatScheduleItem {
	time?: string | null;
	label?: string | null;
}

export interface ShabbatStatus {
	state: "now" | "next";
	index: number;
	label: string;
	minutesUntil: number;
}

export function parseClock(text: string | null | undefined): number | null;
export function pacificClock(date: Date): { weekday: number; minutes: number };
export function shabbatStatus(options: {
	now?: Date;
	schedule: ReadonlyArray<ShabbatScheduleItem | null | undefined>;
	closes?: string | null;
}): ShabbatStatus | null;
export function splitMinutes(total: number): {
	days: number;
	hours: number;
	minutes: number;
};

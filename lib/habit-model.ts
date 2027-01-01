export const HABIT_KEYS = [
  "weight",
  "cold_bath",
  "meditation",
  "training",
  "shake",
  "yoga",
  "red_light",
  "laughter",
  "reading",
  "supplements",
  "sun",
  "hydration",
  "walk",
  "treadmill",
  "bike",
] as const;

export type HabitKey = (typeof HABIT_KEYS)[number];
export type HabitChoice = HabitKey | "";

export type HabitRow = {
  id: string;
  habitKey: HabitChoice;
  position: number;
};

export type HabitCheck = {
  habitKey: HabitKey;
  date: string;
};

export type HistoryRange = "week" | "month" | "year";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isHabitKey(value: unknown): value is HabitKey {
  return typeof value === "string" && (HABIT_KEYS as readonly string[]).includes(value);
}

export function isHabitChoice(value: unknown): value is HabitChoice {
  return value === "" || isHabitKey(value);
}

export function isDateKey(value: unknown): value is string {
  if (typeof value !== "string" || !DATE.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function localDateKey(date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function parseLocalDate(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function addDays(value: string, days: number): string {
  const date = parseLocalDate(value);
  date.setDate(date.getDate() + days);
  return localDateKey(date);
}

export function weekDates(today: string): string[] {
  const date = parseLocalDate(today);
  const weekday = date.getDay();
  const mondayOffset = weekday === 0 ? -6 : 1 - weekday;
  const monday = addDays(today, mondayOffset);
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

export function rangeBounds(range: HistoryRange, today: string): { from: string; to: string } {
  if (range === "week") {
    const days = weekDates(today);
    return { from: days[0], to: days[6] };
  }
  if (range === "month") {
    const date = parseLocalDate(today);
    const from = localDateKey(new Date(date.getFullYear(), date.getMonth(), 1));
    const to = localDateKey(new Date(date.getFullYear(), date.getMonth() + 1, 0));
    return { from, to };
  }
  const year = parseLocalDate(today).getFullYear();
  return { from: `${year}-01-01`, to: `${year}-12-31` };
}

export function datesInRange(from: string, to: string): string[] {
  const dates: string[] = [];
  for (let cursor = from; cursor <= to; cursor = addDays(cursor, 1)) dates.push(cursor);
  return dates;
}

export function localDateFromIso(iso: string): string {
  return localDateKey(new Date(iso));
}

export function inHistoryRange(date: string, range: HistoryRange, today: string): boolean {
  const bounds = rangeBounds(range, today);
  return date >= bounds.from && date <= bounds.to;
}

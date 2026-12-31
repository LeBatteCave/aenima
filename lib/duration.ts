export const DEFAULT_TIMED_SECONDS = 10 * 60;
export const MAX_TIMED_SECONDS = (12 * 60 + 59) * 60;
export const LAST_TIMED_STORAGE_KEY = "aenima_last_timed";

export function isTimedSeconds(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 60 && value <= MAX_TIMED_SECONDS && value % 60 === 0;
}

export function splitTimedSeconds(totalSeconds: number): { hours: number; minutes: number } {
  const safe = isTimedSeconds(totalSeconds) ? totalSeconds : DEFAULT_TIMED_SECONDS;
  return {
    hours: Math.floor(safe / 3600),
    minutes: Math.floor((safe % 3600) / 60),
  };
}

export function joinTimedSeconds(hours: number, minutes: number): number {
  return (hours * 60 + minutes) * 60;
}

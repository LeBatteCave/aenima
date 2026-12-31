import { isTimedSeconds, LAST_TIMED_STORAGE_KEY } from "./duration";

export function persistTimedLocal(seconds: number) {
  if (!isTimedSeconds(seconds)) return;
  localStorage.setItem(LAST_TIMED_STORAGE_KEY, String(seconds));
}

export function readStoredTimed(): number | null {
  const stored = Number(localStorage.getItem(LAST_TIMED_STORAGE_KEY));
  return isTimedSeconds(stored) ? stored : null;
}

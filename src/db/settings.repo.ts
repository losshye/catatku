import { clampCycleStartDay } from '../domain/date';

const CYCLE_START_DAY_KEY = 'catatku:cycleStartDay:v1';
export const SETTINGS_CHANGED_EVENT = 'catatku:settings-changed';

export function getCycleStartDay(): number {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage?.getItem === 'function') {
      const raw = window.localStorage.getItem(CYCLE_START_DAY_KEY);
      if (raw) {
        return clampCycleStartDay(Number.parseInt(raw, 10));
      }
    }
  } catch {
    // Ignore storage access errors
  }
  return 1;
}

export function setCycleStartDay(day: number): number {
  const safeDay = clampCycleStartDay(day);
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage?.setItem === 'function') {
      window.localStorage.setItem(CYCLE_START_DAY_KEY, String(safeDay));
      window.dispatchEvent(new Event(SETTINGS_CHANGED_EVENT));
    }
  } catch {
    // Ignore storage access errors
  }
  return safeDay;
}

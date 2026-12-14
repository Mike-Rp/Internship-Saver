/** Date-only values stay in the user's local calendar, without UTC parsing or date rollover. */
export function parseCalendarDate(value?: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? "");
  if (!match) return null;
  const [, year, month, day] = match.map(Number);
  if (year < 1) return null;
  // Noon avoids ordinary DST midnight transitions. setFullYear preserves years 0001–0099.
  const date = new Date(0);
  date.setHours(12, 0, 0, 0);
  date.setFullYear(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
    ? date
    : null;
}

/** Format a valid Date's local calendar fields; this does not convert an instant to UTC. */
export function calendarIso(date: Date) {
  return `${String(date.getFullYear()).padStart(4, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/**
 * Return a day ordinal from local calendar fields, not an elapsed-time timestamp.
 * Subtract ordinals for calendar-day distances across 23-hour and 25-hour DST days.
 * Callers must supply a valid Date.
 */
export function calendarDay(date: Date) {
  const utc = new Date(0);
  utc.setUTCFullYear(date.getFullYear(), date.getMonth(), date.getDate());
  utc.setUTCHours(0, 0, 0, 0);
  return utc.getTime() / 86400000;
}

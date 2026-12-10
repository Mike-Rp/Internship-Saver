import { todayIso, type Application } from "./data";
import { calendarIso, parseCalendarDate } from "./calendar";

export function followUpDueDate(app: Application): string | null {
  if (["saved", "offer", "rejected"].includes(app.status)) return null;
  if (parseCalendarDate(app.followUp)) return app.followUp!;
  if (app.status !== "applied" && app.status !== "noreply") return null;

  // Calendar-day arithmetic keeps the seven-day fallback stable across DST changes.
  const date = parseCalendarDate(app.dateApplied);
  if (!date) return null;
  date.setDate(date.getDate() + 7);
  return calendarIso(date);
}

export function dueFollowUps(
  apps: readonly Application[],
  dismissed: readonly string[],
  today = todayIso(),
): Application[] {
  if (!parseCalendarDate(today)) return [];
  return apps
    .map((app) => ({ app, due: followUpDueDate(app) }))
    .filter(
      (entry): entry is { app: Application; due: string } =>
        entry.due !== null && entry.due <= today && !dismissed.includes(entry.app.id),
    )
    .sort(
      (a, b) => a.due.localeCompare(b.due) || a.app.dateApplied.localeCompare(b.app.dateApplied),
    )
    .map(({ app }) => app);
}

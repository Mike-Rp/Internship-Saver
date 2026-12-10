import { todayIso, type Application } from "./data";

export function followUpDueDate(app: Application): string | null {
  if (["saved", "offer", "rejected"].includes(app.status)) return null;
  if (app.followUp) return app.followUp;
  if (app.status !== "applied" && app.status !== "noreply") return null;

  // Calendar-day arithmetic keeps the seven-day fallback stable across DST changes.
  const date = new Date(`${app.dateApplied}T12:00:00`);
  date.setDate(date.getDate() + 7);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function dueFollowUps(
  apps: readonly Application[],
  dismissed: readonly string[],
  today = todayIso(),
): Application[] {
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

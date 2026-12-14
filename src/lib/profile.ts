export interface Profile {
  id: string;
  name: string;
  goal: number;
  dismissed: string[];
}

export function normalizeProfile(value: unknown, ownerId: string): Profile {
  if (!value || typeof value !== "object" || !("id" in value) || value.id !== ownerId)
    throw new Error("Your workspace profile was unavailable. Please try again.");
  const row = value as Record<string, unknown>;
  const goal =
    typeof row.goal === "number" && Number.isFinite(row.goal)
      ? Math.min(60, Math.max(5, Math.round(row.goal)))
      : 20;
  const dismissed = Array.isArray(row.dismissed)
    ? row.dismissed.filter((id): id is string => typeof id === "string" && !!id.trim())
    : [];
  return {
    id: ownerId,
    name: typeof row.name === "string" ? row.name.trim() : "",
    goal,
    dismissed: [...new Set(dismissed)],
  };
}

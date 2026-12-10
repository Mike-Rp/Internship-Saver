import { describe, expect, it } from "vitest";
import { monthlyApplicationCount, SEED, STAGES, type Application } from "./data";

function application(dateApplied: string, status: Application["status"] = "applied"): Application {
  return { ...SEED[0], dateApplied, status };
}

describe("monthly application goal", () => {
  it("ignores impossible dates that happen to have this month's prefix", () => {
    const invalid = ["2026-12-00", "2026-12-32", "2026-12-01junk"].map((date) => application(date));
    expect(monthlyApplicationCount(invalid, new Date(2026, 11, 15))).toBe(0);
  });
  const dates = ["2026-11-30", "2026-12-01", "2026-12-31", "2027-01-01", "2025-12-01"];
  const apps = dates.map((date) => application(date));

  it("includes both calendar month boundaries and excludes adjacent months and other years", () => {
    expect(monthlyApplicationCount(apps, new Date(2026, 11, 15, 12))).toBe(2);
  });

  it("uses the local month at the first instant, even when UTC is still in the previous month", () => {
    expect(monthlyApplicationCount(apps, new Date(2026, 11, 1, 0, 0, 0))).toBe(2);
  });

  it("uses the local month at the last instant, even when UTC is already in the next month", () => {
    expect(monthlyApplicationCount(apps, new Date(2026, 11, 31, 23, 59, 59, 999))).toBe(2);
  });

  it("resets at local New Year", () => {
    expect(monthlyApplicationCount(apps, new Date(2027, 0, 1, 0, 0, 0))).toBe(1);
  });

  it("handles leap-day submissions without date parsing or timezone shifts", () => {
    const leapApps = ["2028-01-31", "2028-02-01", "2028-02-29", "2028-03-01"].map((date) =>
      application(date),
    );
    expect(monthlyApplicationCount(leapApps, new Date(2028, 1, 29, 23, 59))).toBe(2);
    expect(monthlyApplicationCount(leapApps, new Date(2028, 2, 1, 0, 0))).toBe(1);
  });

  it("excludes Saved even with an applied timestamp, and includes every submitted status", () => {
    const saved = { ...application("2026-12-01", "saved"), timeline: { applied: "2026-12-01" } };
    const submitted = STAGES.filter((status) => status !== "saved").map((status) =>
      application("2026-12-01", status),
    );
    expect(monthlyApplicationCount([saved], new Date(2026, 11, 15))).toBe(0);
    expect(monthlyApplicationCount([saved, ...submitted], new Date(2026, 11, 15))).toBe(
      submitted.length,
    );
  });

  it("uses the submitted date rather than the date a status changed", () => {
    const interview = {
      ...application("2026-11-30", "interview"),
      timeline: { interview: "2026-12-01" },
    };
    expect(monthlyApplicationCount([interview], new Date(2026, 11, 15))).toBe(0);
    expect(monthlyApplicationCount([], new Date(2026, 11, 15))).toBe(0);
  });
});

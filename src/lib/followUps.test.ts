import { describe, expect, it } from "vitest";
import { SEED, type Application } from "./data";
import { dueFollowUps, followUpDueDate } from "./followUps";

function app(id: string, changes: Partial<Application> = {}): Application {
  return {
    ...SEED[0],
    id,
    status: "applied",
    dateApplied: "2026-12-01",
    followUp: undefined,
    ...changes,
  };
}

describe("follow-up reminders", () => {
  it("falls back from invalid explicit dates and ignores invalid submitted dates", () => {
    expect(followUpDueDate(app("bad-followup", { followUp: "2026-02-30" }))).toBe("2026-12-08");
    expect(followUpDueDate(app("bad-application", { dateApplied: "nonsense" }))).toBeNull();
    expect(dueFollowUps([app("one")], [], "not-today")).toEqual([]);
  });
  it("suppresses the seven-day fallback when an explicit date is still in the future", () => {
    const future = app("future", { followUp: "2026-12-11" });
    expect(dueFollowUps([future], [], "2026-12-10")).toEqual([]);
    expect(followUpDueDate(future)).toBe("2026-12-11");
  });

  it("includes explicit dates due today or overdue even for recently submitted applications", () => {
    const today = app("today", { dateApplied: "2026-12-10", followUp: "2026-12-10" });
    const overdue = app("overdue", { dateApplied: "2026-12-08", followUp: "2026-12-09" });
    expect(dueFollowUps([today, overdue], [], "2026-12-10")).toEqual([overdue, today]);
  });

  it("falls back to seven calendar days for Applied and No reply only", () => {
    const sixDays = app("six", { dateApplied: "2026-12-04" });
    const sevenDays = app("seven", { dateApplied: "2026-12-03" });
    const eightDays = app("eight", { dateApplied: "2026-12-02", status: "noreply" });
    expect(dueFollowUps([sixDays, sevenDays, eightDays], [], "2026-12-10")).toEqual([
      eightDays,
      sevenDays,
    ]);
  });

  it("honors explicit reminders for active later stages without inventing fallback reminders", () => {
    for (const status of ["emailConfirmation", "codeAssessment", "interview"] as const) {
      const scheduled = app(status, { status, followUp: "2026-12-10" });
      expect(dueFollowUps([scheduled], [], "2026-12-10")).toEqual([scheduled]);
      expect(dueFollowUps([{ ...scheduled, followUp: undefined }], [], "2026-12-10")).toEqual([]);
    }
  });

  it("excludes saved, completed and dismissed applications even if they have a due date", () => {
    const inactive = (["saved", "offer", "rejected"] as const).map((status) =>
      app(status, { status, followUp: "2026-12-01" }),
    );
    expect(dueFollowUps([...inactive, app("dismissed")], ["dismissed"], "2026-12-10")).toEqual([]);
  });

  it("sorts explicit and fallback reminders by due date without changing source order", () => {
    const newest = app("newest", { dateApplied: "2026-12-09", followUp: "2026-12-09" });
    const oldestApplication = app("oldest-application", {
      dateApplied: "2026-11-01",
      followUp: "2026-12-10",
    });
    const fallback = app("fallback");
    const input = [newest, oldestApplication, fallback];
    expect(dueFollowUps(input, [], "2026-12-10")).toEqual([fallback, newest, oldestApplication]);
    expect(input).toEqual([newest, oldestApplication, fallback]);
  });

  it.each([
    ["2026-12-28", "2027-01-04"],
    ["2028-02-23", "2028-03-01"],
    ["2026-03-05", "2026-03-12"],
    ["2026-10-29", "2026-11-05"],
  ])("adds seven local calendar days across boundaries: %s → %s", (dateApplied, expected) => {
    expect(followUpDueDate(app("boundary", { dateApplied }))).toBe(expected);
  });
});

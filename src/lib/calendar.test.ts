import { describe, expect, it } from "vitest";
import { calendarDay, calendarIso, parseCalendarDate } from "./calendar";

describe("local calendar dates", () => {
  it.each(["2026-12-01", "2028-02-29", "0099-01-01"])(
    "round-trips %s without UTC conversion",
    (value) => {
      expect(calendarIso(parseCalendarDate(value)!)).toBe(value);
    },
  );
  it.each([
    undefined,
    "",
    "2026-02-29",
    "2026-04-31",
    "2026-13-01",
    "2026-00-10",
    "0000-01-01",
    "2026-12-01T12:00:00Z",
    "nonsense",
  ])("rejects invalid date %s", (value) => {
    expect(parseCalendarDate(value)).toBeNull();
  });
  it("counts calendar days across daylight-saving changes", () => {
    expect(calendarDay(new Date(2026, 2, 9)) - calendarDay(new Date(2026, 2, 7))).toBe(2);
    expect(calendarDay(new Date(2026, 10, 2)) - calendarDay(new Date(2026, 9, 31))).toBe(2);
  });
});

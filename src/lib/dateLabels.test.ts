import { afterEach, describe, expect, it, vi } from "vitest";
import { daysSince, formatDate, relativeDays } from "./data";
afterEach(() => vi.useRealTimers());
describe("date labels", () => {
  it("never displays Invalid Date or NaN", () => {
    expect(daysSince("invalid")).toBe(0);
    expect(formatDate("2026-02-30")).toBe("—");
    expect(relativeDays("invalid")).toBe("—");
  });
  it("labels local dates across DST and future dates correctly", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 2, 9, 0));
    expect(daysSince("2026-03-07")).toBe(2);
    expect(relativeDays("2026-03-10")).toBe("In 1 day");
    expect(relativeDays("2026-03-11")).toBe("In 2 days");
  });
});

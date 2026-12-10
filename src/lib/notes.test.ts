import { afterEach, describe, expect, it, vi } from "vitest";
import { deadlineInfo } from "./notes";

afterEach(() => vi.useRealTimers());
describe("note deadlines", () => {
  it.each(["2026-02-30", "bad-date", "2026-12-01T10:00:00Z", undefined])(
    "ignores invalid deadline %s",
    (date) => {
      expect(deadlineInfo(date)).toBeNull();
    },
  );
  it("uses calendar days for imminent deadlines", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 2, 7, 23));
    expect(deadlineInfo("2026-03-09")).toMatchObject({ days: 2, soon: true, past: false });
  });
});

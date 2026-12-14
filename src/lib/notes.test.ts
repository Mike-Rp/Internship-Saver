import { afterEach, describe, expect, it, vi } from "vitest";
import { deadlineInfo, previewFor, uid } from "./notes";

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
it("uses collision-resistant note and link identifiers", () => {
  const first = uid(),
    second = uid();
  expect(first).toMatch(/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i);
  expect(second).not.toBe(first);
});
describe("link platform detection", () => {
  it.each([
    ["https://jobstreet.com.sg/job/123", "jobstreet"],
    ["https://jobstreet.co.id/job/123", "jobstreet"],
    ["https://jobstreet.com.my/job/123", "jobstreet"],
    ["https://jobs.linkedin.com/123", "linkedin"],
    ["https://fb.com/groups/interns", "facebook"],
    ["https://notlinkedin.com/job", "website"],
    ["https://facebook.com.example.net/job", "website"],
  ])("classifies regional domains and hostname boundaries: %s", (url, platform) => {
    expect(previewFor(url).platform).toBe(platform);
  });

  it("derives readable metadata locally without fetching the remote page", () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    expect(previewFor("https://www.linkedin.com/jobs/react_native-intern-123456?ref=mail#apply"))
      .toMatchObject({ domain: "linkedin.com", title: "React Native Intern · LinkedIn",
        site: "LinkedIn", platform: "linkedin" });
    expect(previewFor("mailto:hr@example.com?subject=Internship"))
      .toMatchObject({ site: "Email", platform: "email", domain: "hr@example.com" });
    expect(previewFor("https://example.com/jobs/%E0%A4%A").url)
      .toBe("https://example.com/jobs/%E0%A4%A");
    expect(fetch).not.toHaveBeenCalled();
  });
  it("uses the destination hostname, not platform names in paths or queries", () => {
    expect(previewFor("https://example.com/linkedin.com?via=facebook.com").platform).toBe(
      "website",
    );
    expect(previewFor("https://linkedin.com.evil.example/job").platform).toBe("website");
    expect(previewFor("https://www.linkedin.com/jobs/123").platform).toBe("linkedin");
    expect(previewFor("https://jobstreet.com.ph/job/123").platform).toBe("jobstreet");
  });
});
describe("note deadlines", () => {
  it.each([
    ["2026-12-08", -1, false, true, "1d overdue"],
    ["2026-12-09", 0, true, false, "Today"],
    ["2026-12-10", 1, true, false, "Tomorrow"],
    ["2026-12-12", 3, true, false, "In 3 days"],
    ["2026-12-13", 4, false, false, "In 4 days"],
  ] as const)("classifies the urgency boundary for %s", (iso, days, soon, past, relative) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 9, 23, 59, 59));
    expect(deadlineInfo(iso)).toMatchObject({ days, soon, past, relative });
    vi.setSystemTime(new Date(2026, 11, 9, 0, 0, 1));
    expect(deadlineInfo(iso)).toMatchObject({ days, soon, past, relative });
  });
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

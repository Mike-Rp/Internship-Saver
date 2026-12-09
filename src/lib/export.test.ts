import { describe, expect, it } from "vitest";
import { applicationsCsv } from "./export";
import type { Application } from "./data";

describe("application milestone export", () => {
  it("includes both optional dates in the exported record", () => {
    const app: Application = {
      id: "one",
      company: "Company",
      role: "Intern",
      setup: "remote",
      location: "",
      platform: "other",
      dateApplied: "2026-12-01",
      status: "applied",
      progress: 30,
      notes: "",
      images: [],
      timeline: { emailConfirmation: "2026-12-02", codeAssessment: "2026-12-03" },
    };
    const csv = applicationsCsv([app]);
    expect(csv).toContain('"Email confirmation received","Code assessment"');
    expect(csv).toContain('"2026-12-02","2026-12-03"');
  });
});

import { describe, expect, it } from "vitest";
import { applicationsCsv, csvCell } from "./export";
import type { Application } from "./data";

const app: Application = {
  id: "one",
  company: "Company",
  role: "Intern",
  setup: "remote",
  location: "Manila",
  platform: "other",
  dateApplied: "2026-12-01",
  status: "applied",
  progress: 30,
  notes: "",
  images: [],
  timeline: {},
};

describe("readable application export", () => {
  it("accepts immutable snapshots without reordering records or altering protected source text", () => {
    const first = Object.freeze({ ...app, company: "Zulu", notes: "=SUM(1,2)" });
    const second = Object.freeze({ ...app, id: "two", company: "Alpha" });
    const snapshot = Object.freeze([first, second]);
    const csv = applicationsCsv(snapshot);
    expect(csv.indexOf('"Zulu"')).toBeLessThan(csv.indexOf('"Alpha"'));
    expect(csv).toContain("\"'=SUM(1,2)\"");
    expect(first.notes).toBe("=SUM(1,2)");
    expect(snapshot.map((record) => record.id)).toEqual(["one", "two"]);
  });
  it.each([
    ["saved", "Saved"],
    ["applied", "Applied"],
    ["emailConfirmation", "Email confirmation received"],
    ["codeAssessment", "Code assessment"],
    ["interview", "Interviewing"],
    ["offer", "Offer"],
    ["rejected", "Rejected"],
    ["noreply", "No reply"],
  ] as const)("exports status %s as %s", (status, label) => {
    expect(applicationsCsv([{ ...app, status }])).toContain(
      `"Company","Intern","${label}","Remote"`,
    );
  });

  it.each([
    ["jobstreet", "JobStreet"],
    ["linkedin", "LinkedIn"],
    ["facebook", "Facebook"],
    ["email", "Email"],
    ["other", "Other"],
  ] as const)("exports platform %s as %s", (platform, label) => {
    expect(applicationsCsv([{ ...app, platform }])).toContain(`"Manila","${label}","2026-12-01"`);
  });

  it.each([
    ["onsite", "On-site"],
    ["remote", "Remote"],
    ["hybrid", "Hybrid"],
  ] as const)("exports setup %s as %s", (setup, label) => {
    expect(applicationsCsv([{ ...app, setup }])).toContain(`"Applied","${label}","Manila"`);
  });

  it("keeps BOM, CRLF records, escaping, formula protection and both status dates in the same export", () => {
    const csv = applicationsCsv([
      {
        ...app,
        company: ' =HYPERLINK("https://example.com","click")',
        role: "+SUM(1,2)",
        status: "codeAssessment",
        applicationType: "job",
        setup: "onsite",
        platform: "linkedin",
        location: 'Manila, "Metro"',
        notes: 'First line, with a comma\r\n\r\n  Indented "quote"',
        rejectionReason: "@SUM(1,2)",
        timeline: { emailConfirmation: "2026-12-02", codeAssessment: "2026-12-03" },
      },
      { ...app, status: "emailConfirmation", timeline: {} },
    ]);
    const header =
      '"Company","Role","Status","Setup","Location","Platform","Date applied","Contact email","Link","Progress","Follow-up","Notes","Rejection reason","Email confirmation received","Code assessment","Application type"';
    const firstRow = `"' =HYPERLINK(""https://example.com"",""click"")","'+SUM(1,2)","Code assessment","On-site","Manila, ""Metro""","LinkedIn","2026-12-01","","","30","","First line, with a comma\r\n\r\n  Indented ""quote""","'@SUM(1,2)","2026-12-02","2026-12-03"`;
    const secondRow =
      '"Company","Intern","Email confirmation received","Remote","Manila","Other","2026-12-01","","","30","","","","",""';
    expect(csv).toBe(`\uFEFF${header}\r\n${firstRow},"Job"\r\n${secondRow},""`);
  });

  it("exports a header-only CSV when there are no applications", () => {
    const csv = applicationsCsv([]);
    expect(csv.startsWith('\uFEFF"Company","Role","Status"')).toBe(true);
    expect(csv.split("\r\n")).toHaveLength(1);
    expect(csv.endsWith('"Email confirmation received","Code assessment","Application type"')).toBe(true);
  });
});

describe("spreadsheet-safe cells", () => {
  it.each(["\u0000=1+1", "\u200b+SUM(A1:A2)", "\u2060@SUM(A1:A2)", "\u202e-1+2"])(
    "protects formulas hidden behind invisible prefixes: %j",
    (value) => {
      expect(csvCell(value)).toBe(`"'${value}"`);
    },
  );
  it.each(["=1+1", "+SUM(A1:A2)", "-1+2", "@SUM(A1:A2)", " \t=1+1", "\r\n+1", "\uFEFF@A1"])(
    "protects formula-like content %j",
    (value) => {
      expect(csvCell(value)).toBe(`"'${value}"`);
    },
  );

  it("quotes separators, embedded quotes and multiline text without changing the content", () => {
    expect(csvCell('First, "quoted"\n\n  Next line')).toBe('"First, ""quoted""\n\n  Next line"');
    expect(csvCell(undefined)).toBe('""');
    expect(csvCell(0)).toBe('"0"');
    expect(csvCell("R&D — Makati")).toBe('"R&D — Makati"');
  });
});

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

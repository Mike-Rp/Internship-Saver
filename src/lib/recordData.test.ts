import { expect, it } from "vitest";
import { readApplication, readNote } from "./recordData";
import { DEFAULT_PROGRESS, STAGES } from "./data";

it.each(["job", "internship"] as const)("retains the stored %s application type", (applicationType) => {
  expect(readApplication("one", { applicationType }).applicationType).toBe(applicationType);
});

it.each([undefined, null, "other", "JOB", 12])("leaves missing or invalid application type %j unclassified", (applicationType) => {
  expect(readApplication("one", { applicationType, role: "Intern", company: "Example Interns" })
    .applicationType).toBeUndefined();
});
it("loads malformed legacy application values without invalid enums, dates or numbers", () => {
  expect(
    readApplication("one", {
      status: "unknown",
      platform: "__proto__",
      progress: NaN,
      dateApplied: "2026-02-30",
      timeline: { interview: "bad" },
      images: ["image", null],
    }),
  ).toMatchObject({
    id: "one",
    status: "saved",
    platform: "other",
    progress: 10,
    dateApplied: "",
    timeline: {},
    images: ["image"],
  });
});

it.each(STAGES)("preserves the %s stage and its default progress", (status) => {
  expect(readApplication("one", { status })).toMatchObject({
    status, progress: DEFAULT_PROGRESS[status],
  });
});

it.each([[-5, 0], [0, 0], [42.5, 42.5], [100, 100], [101, 100]])(
  "bounds persisted progress %s to %s",
  (progress, expected) => {
    expect(readApplication("one", { progress }).progress).toBe(expected);
  },
);

it("accepts only real calendar dates in known timeline stages", () => {
  expect(readApplication("one", {
    dateApplied: "2024-02-29", followUp: "2025-02-29",
    timeline: {
      applied: "2024-02-29", emailConfirmation: "2024-03-01",
      codeAssessment: "2024-03-02", interview: "2024-04-31", unknown: "2024-03-03",
    },
  })).toMatchObject({
    dateApplied: "2024-02-29", followUp: undefined,
    timeline: {
      applied: "2024-02-29", emailConfirmation: "2024-03-01", codeAssessment: "2024-03-02",
    },
  });
});

it.each([null, undefined, [], "record", 12])("handles non-object records: %j", (value) => {
  expect(readApplication("app", value)).toMatchObject({ id: "app", status: "saved", timeline: {} });
  expect(readNote("note", value)).toMatchObject({ id: "note", status: "toapply", links: [] });
});

it("requires a valid deadline for reminders and literal booleans for flags", () => {
  expect(readNote("one", { deadline: "2024-02-29", reminder: true, pinned: true }))
    .toMatchObject({ deadline: "2024-02-29", reminder: true, pinned: true });
  expect(readNote("one", { deadline: "2025-02-29", reminder: true, pinned: 1 }))
    .toMatchObject({ deadline: undefined, reminder: false, pinned: false });
});

it("keeps valid link labels and identifiers while discarding incomplete links", () => {
  const links = Object.freeze([
    Object.freeze({ id: "valid", url: "https://example.com/jobs?a=1#apply", label: "Apply" }),
    Object.freeze({ id: "", url: "https://example.com" }),
    Object.freeze({ id: "missing" }),
  ]);
  expect(readNote("one", { links }).links).toEqual([
    { id: "valid", url: "https://example.com/jobs?a=1#apply", label: "Apply" },
  ]);
  expect(links).toHaveLength(3);
});
it("loads incomplete notes safely and rejects unusable stored links", () => {
  expect(
    readNote("note", {
      title: 4,
      links: [null, { id: "bad", url: "javascript:alert(1)" }, { id: "good", url: "example.com" }],
      reminder: "false",
      pinned: "false",
      createdAt: Infinity,
    }),
  ).toMatchObject({
    id: "note",
    title: "",
    links: [{ id: "good", url: "https://example.com/" }],
    reminder: false,
    pinned: false,
    createdAt: 0,
    images: [],
  });
});

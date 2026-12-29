import { expect, it } from "vitest";
import { listingHints } from "./listingText";

it.each([
  ["Onsquare Inc. E", "Onsquare Inc."],
  ["Onsquare Inc.2", "Onsquare Inc."],
  ["Bright Labs ↗", "Bright Labs"],
  ["A & B Design", "A & B Design"],
])("reads the employer between the role and work setup: %s", (line, expected) => {
  const result = listingHints(`Product Designer\n${line}\nWork from Home\nFull-time`);
  expect(result.organization).toBe(expected);
  expect(result.details).toBe("Full-time");
});

it.each(["Apply now", "PHP 30,000", "Full-time", "Job details"])(
  "does not use %s as the employer",
  (line) => {
    expect(listingHints(`Product Designer\n${line}\nRemote`).organization).toBeUndefined();
  },
);

it("separates employer, link icon and repeated remote location in a job header", () => {
  const hints = listingHints(
    [
      "Product Designer (UX/Ul, Web and Mobile App)",
      "Onsquare Inc. &%",
      "Work from Home",
      "PHP 22,000 - PHP 73,000 a month - Fixed term, Full-time",
      "© Work from Home",
      "Full job description",
    ].join("\n"),
  );
  expect(hints).toMatchObject({
    title: "Product Designer (UX/UI, Web and Mobile App)",
    organization: "Onsquare Inc.",
    location: "Work from Home",
    type: "job",
  });
  expect(hints.url).toBeUndefined();
  expect(hints.details).not.toMatch(/Onsquare|Work from Home|&%/);
});

it.each(["WFH", "Work-from-home", "Onsite", "Hybrid"])(
  "recognizes %s with a labeled employer",
  (location) => {
    expect(listingHints("Company: A & B Corp. ↗\n" + location)).toMatchObject({
      organization: "A & B Corp.",
      location,
    });
  },
);

it("extracts labeled fields and preserves the public link and multiline details", () => {
  expect(
    listingHints(
      "Position: Data Analyst\nCompany: Example\nLocation: Manila\nApply: https://example.com/jobs?id=8#apply\nDetails: Full-time\nBuild reports",
    ),
  ).toEqual({
    title: "Data Analyst",
    organization: "Example",
    location: "Manila",
    url: "https://example.com/jobs?id=8#apply",
    details: "Full-time\nBuild reports",
    type: "job",
  });
});
it("recognizes an internship without inventing missing links", () => {
  expect(listingHints("UX Intern at Studio One\nRemote\nDesign screens")).toEqual({
    title: "UX Intern",
    organization: "Studio One",
    location: "Remote",
    details: "Design screens",
    type: "internship",
  });
});
it("does not suggest unsafe links or invent an employer", () => {
  expect(listingHints("https://user:pass@example.com/role").url).toBeUndefined();
  expect(listingHints("We're hiring!").organization).toBeUndefined();
  expect(listingHints("  ")).toEqual({});
});

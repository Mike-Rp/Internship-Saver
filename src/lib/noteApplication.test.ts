import { expect, it } from "vitest";
import { SEED_NOTES } from "./notes";
import { noteToApplication } from "./noteApplication";
it("chooses safe web and case-insensitive email contacts without mutating a note", () => {
  const note = {
    ...SEED_NOTES[0],
    company: undefined,
    position: undefined,
    title: "Intern at Company at Home",
    images: ["image"],
    links: [
      { id: "bad", url: "javascript:alert(1)" },
      { id: "mail", url: "MAILTO:hr@example.com?subject=Intern" },
      { id: "web", url: "example.com/jobs?role=intern#apply" },
    ],
  };
  const mapped = noteToApplication(note);
  expect(mapped).toMatchObject({
    company: "Company at Home",
    role: "Intern",
    contactEmail: "hr@example.com",
    link: "https://example.com/jobs?role=intern#apply",
    images: ["image"],
  });
  expect(mapped.images).not.toBe(note.images);
});

it("prefers explicit role and company fields and an email link over body text", () => {
  const note = { ...SEED_NOTES[0], title: "Different role at Different company",
    company: "Actual company", position: "Actual role", platform: "website" as const,
    body: "First line\n\nContact fallback@example.com for details.",
    links: [{ id: "mail", url: "mailto:hr%40example.com?subject=Internship" }], images: [] };
  expect(noteToApplication(note)).toMatchObject({ company: "Actual company", role: "Actual role",
    contactEmail: "hr@example.com", link: "", platform: "other", notes: note.body });
});

it.each([
  ["Developer at Example", "Example", "Developer"],
  ["Developer at Example at Home", "Example at Home", "Developer"],
  ["Research this opportunity", "", ""],
])("maps title %s without guessing an unknown company", (title, company, role) => {
  const note = { ...SEED_NOTES[0], title, company: undefined, position: undefined,
    body: "Email hr@example.com for the opening", links: [], images: [] };
  expect(noteToApplication(note)).toMatchObject({ company, role, contactEmail: "hr@example.com" });
});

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

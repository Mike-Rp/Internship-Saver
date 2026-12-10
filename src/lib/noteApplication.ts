import type { Application, Platform } from "./data";
import type { Note } from "./notes";
import { normalizeHttpUrl, normalizeMailto } from "./urls";

export function noteToApplication(note: Note): Partial<Application> {
  const platform: Platform = note.platform === "website" ? "other" : note.platform;
  const mail = note.links.map((link) => normalizeMailto(link.url)).find(Boolean);
  const email = mail
    ? decodeURIComponent(new URL(mail).pathname)
    : note.body.match(/\S+@\S+\.\w+/)?.[0];
  const web = note.links.map((link) => normalizeHttpUrl(link.url)).find(Boolean);
  const split = note.title.indexOf(" at ");
  const company = note.company || (split < 0 ? "" : note.title.slice(split + 4));
  const role = note.position || (split < 0 ? note.title : note.title.slice(0, split));
  return {
    company,
    role: note.position || (company ? role : ""),
    platform,
    link: web ?? "",
    contactEmail: email ?? "",
    images: [...note.images],
    notes: note.body,
    status: "applied",
    progress: 30,
  };
}

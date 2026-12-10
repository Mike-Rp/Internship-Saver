import type { Application } from "./data";
import type { Note } from "./notes";

const optional = (value?: string) => value?.trim() || undefined;

// Trim only the outside of each value. Internal line breaks, indentation and spaces stay intact.
export function trimApplication<T extends Omit<Application, "id">>(app: T): T {
  return {
    ...app,
    company: app.company.trim(),
    role: app.role.trim(),
    location: app.location.trim(),
    contactEmail: optional(app.contactEmail),
    link: optional(app.link),
    dateApplied: app.dateApplied.trim(),
    rejectionReason: optional(app.rejectionReason),
    notes: app.notes.trim(),
    followUp: optional(app.followUp),
  };
}

export function trimNote<T extends Omit<Note, "id" | "createdAt">>(note: T): T {
  return {
    ...note,
    title: note.title.trim(),
    company: optional(note.company),
    position: optional(note.position),
    body: note.body.trim(),
    deadline: optional(note.deadline),
    links: note.links.map((link) => ({
      ...link,
      url: link.url.trim(),
      label: optional(link.label),
    })),
  };
}

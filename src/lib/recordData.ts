import {
  DEFAULT_PROGRESS,
  PLATFORM_META,
  SETUP_META,
  STAGES,
  type Application,
  type Platform,
  type Setup,
  type Status,
} from "./data";
import { NOTE_PLATFORMS, normalizeUrl, type Note, type NoteLink, type NotePlatform } from "./notes";
import { parseCalendarDate } from "./calendar";

const object = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
const text = (value: unknown) => (typeof value === "string" ? value : "");
const strings = (value: unknown) =>
  Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : [];
const date = (value: unknown) =>
  typeof value === "string" && parseCalendarDate(value) ? value : undefined;
const own = (value: unknown, values: readonly string[]) =>
  typeof value === "string" && values.includes(value);

export function readApplication(id: string, value: unknown): Application {
  const row = object(value);
  const status: Status = own(row.status, STAGES) ? (row.status as Status) : "saved";
  const timeline = Object.fromEntries(
    Object.entries(object(row.timeline)).filter(
      ([key, value]) => STAGES.includes(key as Status) && date(value),
    ),
  ) as Application["timeline"];
  return {
    id,
    company: text(row.company),
    role: text(row.role),
    applicationType:
      row.applicationType === "job" || row.applicationType === "internship"
        ? row.applicationType
        : undefined,
    location: text(row.location),
    platform: own(row.platform, Object.keys(PLATFORM_META)) ? (row.platform as Platform) : "other",
    setup: own(row.setup, Object.keys(SETUP_META)) ? (row.setup as Setup) : "remote",
    dateApplied: date(row.dateApplied) ?? "",
    status,
    progress:
      typeof row.progress === "number" && Number.isFinite(row.progress)
        ? Math.min(100, Math.max(0, row.progress))
        : DEFAULT_PROGRESS[status],
    contactEmail: text(row.contactEmail) || undefined,
    link: text(row.link) || undefined,
    rejectionReason: text(row.rejectionReason) || undefined,
    notes: text(row.notes),
    images: strings(row.images),
    followUp: date(row.followUp),
    timeline,
  };
}

export function readNote(id: string, value: unknown): Note {
  const row = object(value);
  const links: NoteLink[] = (Array.isArray(row.links) ? row.links : []).flatMap((value) => {
    const link = object(value),
      url = normalizeUrl(text(link.url));
    return typeof link.id === "string" && link.id && url
      ? [{ id: link.id, url, label: text(link.label) || undefined }]
      : [];
  });
  const deadline = date(row.deadline);
  return {
    id,
    title: text(row.title),
    body: text(row.body),
    company: text(row.company) || undefined,
    position: text(row.position) || undefined,
    platform: own(row.platform, NOTE_PLATFORMS) ? (row.platform as NotePlatform) : "other",
    links,
    images: strings(row.images),
    deadline,
    reminder: !!deadline && row.reminder === true,
    status: row.status === "applied" ? "applied" : "toapply",
    pinned: row.pinned === true,
    createdAt:
      typeof row.createdAt === "number" && Number.isFinite(row.createdAt) && row.createdAt >= 0
        ? row.createdAt
        : 0,
  };
}

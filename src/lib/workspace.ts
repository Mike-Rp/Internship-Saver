import { DEFAULT_PROGRESS, timelineForStatus, type Application } from "./data";
import type { Note } from "./notes";
import { database } from "./supabase";
import {
  APPLICATION_ATTACHMENT_LIMIT,
  NOTE_ATTACHMENT_LIMIT,
  MAX_SCREENSHOT_BYTES,
  SCREENSHOT_TYPES,
} from "./screenshots";
import { trimApplication, trimNote } from "./trimFields";
import { normalizeHttpUrl } from "./urls";
import mapConcurrent from "./mapConcurrent";
import { normalizeProfile } from "./profile";
import { readApplication, readNote } from "./recordData";

export interface Profile {
  id: string;
  name: string;
  goal: number;
  dismissed: string[];
}

export interface Workspace {
  ownerId: string;
  profile: Profile;
  apps: Application[];
  notes: Note[];
}

const imagePaths = new Map<string, string>();
const pendingUploads = new Map<string, Promise<string>>();
let imageGeneration = 0;
const bucket = () => database().storage.from("attachments");
const prefix = "storage:";

function checkAttachmentPath(path: string, ownerId: string) {
  const parts = path.split("/");
  if (
    parts.length !== 2 ||
    parts[0] !== ownerId ||
    !parts[1] ||
    [".", ".."].includes(parts[1]) ||
    /[\\%?#\u0000-\u0020]/.test(path)
  )
    throw new Error("Invalid attachment path or an attachment from another account.");
}

function checkAttachmentLimit(images: string[], limit: number, existing = false) {
  if (images.length > limit && (!existing || images.some((image) => image.startsWith("blob:"))))
    throw new Error(`The limit is ${limit} attachments. Remove extra images before saving.`);
}

export function clearImageCache() {
  imageGeneration += 1;
  imagePaths.clear();
  pendingUploads.clear();
}

export function errorMessage(error: unknown) {
  if (error && typeof error === "object" && "message" in error) return String(error.message);
  return "Something went wrong. Please try again.";
}

export async function displayImages(images: string[], ownerId: string) {
  const generation = imageGeneration;
  return Promise.all(
    images.map(async (image) => {
      if (!image.startsWith(prefix)) return image;
      const path = image.slice(prefix.length);
      checkAttachmentPath(path, ownerId);
      const { data, error } = await bucket().createSignedUrl(path, 3600);
      if (error) throw error;
      if (generation !== imageGeneration)
        throw new Error("This image request expired. Please reopen the workspace.");
      if (typeof data?.signedUrl !== "string" || !normalizeHttpUrl(data.signedUrl))
        throw new Error("Could not create a private image link. Please try again.");
      imagePaths.set(data.signedUrl, path);
      return data.signedUrl;
    }),
  );
}

async function storeImages(images: string[], ownerId: string) {
  const generation = imageGeneration;
  return Promise.all(
    images.map(async (image) => {
      const cached = imagePaths.get(image);
      if (cached) {
        checkAttachmentPath(cached, ownerId);
        return `${prefix}${cached}`;
      }
      if (image.startsWith(prefix)) {
        checkAttachmentPath(image.slice(prefix.length), ownerId);
        return image;
      }
      if (!image.startsWith("blob:")) throw new Error("Please reattach this image before saving.");
      const key = `${generation}:${ownerId}:${image}`;
      const pending = pendingUploads.get(key);
      if (pending) return pending;
      const upload = (async () => {
        const response = await fetch(image);
        const blob = await response.blob();
        if (blob.size === 0)
          throw new Error("This image is empty. Please choose another screenshot.");
        if (!response.ok || !SCREENSHOT_TYPES.includes(blob.type)) {
          throw new Error("Choose a PNG, JPEG, WebP, or GIF image.");
        }
        if (blob.size > MAX_SCREENSHOT_BYTES)
          throw new Error("Each screenshot must be 5 MB or smaller.");
        const path = `${ownerId}/${crypto.randomUUID()}`;
        const { error } = await bucket().upload(path, blob, {
          contentType: blob.type,
          upsert: false,
        });
        if (error) throw error;
        if (generation !== imageGeneration) {
          throw new Error("This image upload expired. Please reopen the workspace.");
        }
        imagePaths.set(image, path);
        return `${prefix}${path}`;
      })();
      pendingUploads.set(key, upload);
      try {
        return await upload;
      } finally {
        if (pendingUploads.get(key) === upload) pendingUploads.delete(key);
      }
    }),
  );
}

async function rows<T extends Application | Note>(
  table: "applications" | "notes",
  ownerId: string,
): Promise<T[]> {
  const records: T[] = [];
  // Supabase limits individual responses; paginate instead of truncating a large workspace.
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await database()
      .from(table)
      .select("id,data")
      .eq("user_id", ownerId)
      .order("created_at", { ascending: false })
      .order("id")
      .range(offset, offset + 499);
    if (error) throw error;
    if (!Array.isArray(data))
      throw new Error("Workspace records were unavailable. Please try again.");
    const page = await mapConcurrent(data, 4, async (row) => {
      if (typeof row?.id !== "string" || !row.id)
        throw new Error("A workspace record has no identifier. Please try again.");
      const item = (
        table === "applications" ? readApplication(row.id, row.data) : readNote(row.id, row.data)
      ) as T;
      if (table === "applications") {
        const app = item as Application;
        // Preserve records created when these stages were optional dated milestones.
        if (["saved", "applied", "noreply"].includes(app.status)) {
          const stage = app.timeline?.codeAssessment
            ? "codeAssessment"
            : app.timeline?.emailConfirmation
              ? "emailConfirmation"
              : null;
          if (stage) {
            app.status = stage;
            app.progress = Math.max(app.progress, DEFAULT_PROGRESS[stage]);
          }
        }
        app.timeline = timelineForStatus(app.timeline, app.status);
      }
      item.images = await displayImages(item.images ?? [], ownerId);
      return item;
    });
    records.push(...page);
    if (data.length < 500) return records;
  }
}

export async function loadWorkspace(ownerId: string): Promise<Workspace> {
  const [profile, apps, notes] = await Promise.all([
    database().from("profiles").select("id,name,goal,dismissed").eq("id", ownerId).single(),
    rows<Application>("applications", ownerId),
    rows<Note>("notes", ownerId),
  ]);
  if (profile.error) throw profile.error;
  return { ownerId, profile: normalizeProfile(profile.data, ownerId), apps, notes };
}

export function saveRecord<T extends Application>(
  table: "applications", item: T, ownerId: string, insert?: boolean,
): Promise<T>;
export function saveRecord<T extends Note>(
  table: "notes", item: T, ownerId: string, insert?: boolean,
): Promise<T>;
export async function saveRecord<T extends Application | Note>(
  table: "applications" | "notes",
  item: T,
  ownerId: string,
  insert = false,
): Promise<T> {
  checkAttachmentLimit(
    item.images,
    table === "applications" ? APPLICATION_ATTACHMENT_LIMIT : NOTE_ATTACHMENT_LIMIT,
    !insert,
  );
  const clean = { ...item, ...("dateApplied" in item ? trimApplication(item) : trimNote(item)) };
  const images = await storeImages(item.images, ownerId);
  const previews = await displayImages(images, ownerId);
  const { id, ...payload } = clean;
  const data = { ...payload, images };
  const query = insert
    ? database().from(table).insert({ id, user_id: ownerId, data })
    : database().from(table).update({ data }).eq("id", id).eq("user_id", ownerId);
  const result = await query.select("id").single();
  if (result.error) throw result.error;
  if (!result.data?.id) throw new Error("The save could not be confirmed. Please try again.");
  // Sign before writing so a signing error cannot misreport a committed insert.
  return { ...item, ...clean, images: previews };
}

export async function refreshImageLinks(workspace: Workspace): Promise<Workspace> {
  const renew = async <T extends Application | Note>(item: T): Promise<T> => ({
    ...item,
    images: await displayImages(
      item.images.map((image) => {
        const path = imagePaths.get(image);
        return path ? `${prefix}${path}` : image;
      }),
      workspace.ownerId,
    ),
  });
  const [apps, notes] = await Promise.all([
    Promise.all(workspace.apps.map(renew)),
    Promise.all(workspace.notes.map(renew)),
  ]);
  return { ...workspace, apps, notes };
}

export async function deleteRecord(table: "applications" | "notes", id: string, ownerId: string) {
  const { error } = await database()
    .from(table)
    .delete()
    .eq("id", id)
    .eq("user_id", ownerId)
    .select("id")
    .single();
  if (error) throw error;
  // Files can be shared by duplicated notes and applications. Do not delete shared attachments here.
}

export async function createApplicationFromNote(
  item: Application,
  noteId: string,
  ownerId: string,
) {
  const clean = trimApplication(item);
  checkAttachmentLimit(item.images, APPLICATION_ATTACHMENT_LIMIT);
  const images = await storeImages(item.images, ownerId);
  const previews = await displayImages(images, ownerId);
  const { id, ...payload } = clean;
  const { error } = await database().rpc("create_application_from_note", {
    p_id: id,
    p_data: { ...payload, images },
    p_note_id: noteId,
  });
  if (error) throw error;
  return { ...clean, images: previews };
}

export async function saveProfile(ownerId: string, patch: Partial<Omit<Profile, "id">>) {
  const { data, error } = await database()
    .from("profiles")
    .update(patch)
    .eq("id", ownerId)
    .select("id,name,goal,dismissed")
    .single();
  if (error) throw error;
  return normalizeProfile(data, ownerId);
}

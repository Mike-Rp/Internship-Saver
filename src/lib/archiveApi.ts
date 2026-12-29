import { database } from "./supabase";
import { listingSource, type ArchiveData, type Listing } from "./archive";
import { normalizeHttpUrl } from "./urls";

export type Decision = "approve" | "decline" | "delete";
export type Submission = Omit<Listing, "id" | "hasImage"> & {
  submitterName: string;
  publicCredit: boolean;
  images: string[];
};

export async function readArchive(workspace: boolean): Promise<ArchiveData> {
  const { data, error } = await database().rpc("read_archive", { p_manage: workspace });
  if (error) throw error;
  const reviewer = workspace && data.reviewer === true;
  const rows: (Listing & { pending: boolean })[] = data.entries;
  return {
    reviewer,
    entries: rows.flatMap((row) => {
      if (row.pending !== false && !reviewer) return [];
      const url = normalizeHttpUrl(row.url);
      if (!url) return [];
      return [{ ...row, url, source: listingSource(url) }];
    }),
  };
}

export async function submitArchive(entry: Submission) {
  const { error } = await database().rpc(
    entry.publicCredit
      ? "submit_credited_listing"
      : entry.images.length
        ? "submit_archive_gallery"
        : "submit_archive",
    {
      ...(entry.images.length
        ? { p_images: entry.images.map((image) => image.split(",")[1]) }
        : {}),
      p_submitter_name: entry.submitterName,
      p_type: entry.type,
      p_title: entry.title,
      p_organization: entry.organization,
      p_location: entry.location,
      p_details: entry.details,
      p_url: entry.url,
    },
  );
  if (error) throw error;
}

export async function readArchiveGallery(id: string) {
  const { data, error } = await database().rpc("read_archive_gallery", { p_id: id });
  if (error || !Array.isArray(data) || !data.length) throw Error("Screenshots unavailable");
  return data.map((image) => "data:image/jpeg;base64," + image);
}

export async function moderateArchive(id: string, action: Decision) {
  const { error } = await database().rpc("moderate_archive", { p_id: id, p_action: action });
  if (error) throw error;
}

export async function editArchive(
  id: string,
  pending: boolean,
  fields: Omit<Listing, "id" | "hasImage">,
) {
  const { error } = await database().rpc("edit_archive", {
    p_id: id,
    p_pending: pending,
    p_type: fields.type,
    p_title: fields.title,
    p_organization: fields.organization,
    p_location: fields.location,
    p_details: fields.details,
    p_url: fields.url,
  });
  if (error) throw error;
}

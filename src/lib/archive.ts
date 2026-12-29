import type { ApplicationType } from "./data";
import { previewFor } from "./notes";

export function listingSource(url: string) {
  const { platform, site, domain } = previewFor(url);
  const label =
    platform !== "website"
      ? site
      : domain === "jobs.smartrecruiters.com"
        ? "SmartRecruiters"
        : domain;
  return { platform, label, domain };
}

export type Listing = {
  hasImage?: boolean;
  id: string;
  type: ApplicationType;
  organization: string;
  title: string;
  location: string;
  details: string;
  url: string;
};

export type ArchiveEntry = Listing & {
  imageCount?: number;
  contributorName?: string;
  pending: boolean;
  submitterName?: string;
  source: ReturnType<typeof listingSource>;
};
export type ArchiveData = { reviewer: boolean; entries: ArchiveEntry[] };

export type ArchiveFilters = { type: ApplicationType | "all"; search: string; listing?: string };

export function readArchiveFilters(): ArchiveFilters {
  const params = new URLSearchParams(window.location.hash.slice("#/archive?".length));
  const type = params.get("type");
  const listing = params.get("listing");
  if (listing) return { type: "all", search: "", listing };
  return {
    type: type === "job" || type === "internship" ? type : "all",
    search: params.get("q") ?? "",
  };
}

export function archiveHash({ type = "all", search = "", listing }: Partial<ArchiveFilters> = {}) {
  const params = new URLSearchParams();
  if (listing) params.set("listing", listing);
  else {
    if (type !== "all") params.set("type", type);
    if (search) params.set("q", search);
  }
  return params.size ? "#/archive?" + params : "#/archive";
}

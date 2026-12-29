import { ArrowRight, ArrowUpRight, ChevronDown, Link2, Pencil } from "lucide-react";
import { useEffect, useState } from "react";
import {
  archiveHash,
  readArchiveFilters,
  type ArchiveFilters,
  type ArchiveData,
  type ArchiveEntry,
} from "../lib/archive";
import { readArchive, moderateArchive, type Decision } from "../lib/archiveApi";
import ArchiveForm from "./ArchiveForm";
import ArchiveImage from "./ArchiveImage";
import ArchiveDescription from "./ArchiveDescription";
import ApplicationTypeBadge from "./ApplicationTypeBadge";
import { useStore } from "../lib/store";
import { Button, CompanyLogo, ConfirmDialog, PlatformIcon, Segmented, TextInput } from "./ui";

function CopyLink({ hash, label }: { hash: string; label: string }) {
  const { toast } = useStore();
  const [manual, setManual] = useState("");
  const url = window.location.origin + window.location.pathname + hash;
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setManual("");
      toast("Link copied");
    } catch {
      setManual(url);
    }
  }
  return (
    <div className="max-w-full">
      <Button variant="secondary" onClick={copy}>
        <Link2 className="size-4" />
        {label}
      </Button>
      {manual === url && (
        <label className="mt-2 block text-sm">
          Select and copy this link
          <TextInput readOnly value={url} onFocus={(event) => event.target.select()} />
        </label>
      )}
    </div>
  );
}

export default function ArchiveList({
  preview = false,
  workspace = false,
}: {
  preview?: boolean;
  workspace?: boolean;
}) {
  const { navigate, toast } = useStore();
  const [data, setData] = useState<ArchiveData>();
  const [failed, setFailed] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [editing, setEditing] = useState<ArchiveEntry>();
  const [form, setForm] = useState(false);
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<{
    id: string;
    title: string;
    action: "delete" | "decline";
  }>();
  const reload = () => setRefresh((n) => n + 1);
  useEffect(() => {
    let active = true;
    let loading = false;
    async function sync() {
      if (loading || document.hidden) return;
      loading = true;
      try {
        const result = await readArchive(workspace);
        if (active) {
          setData(result);
          setFailed(false);
        }
      } catch {
        if (active) setFailed(true);
      } finally {
        loading = false;
      }
    }
    void sync();
    const timer = window.setInterval(sync, 30_000);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("online", sync);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("online", sync);
    };
  }, [workspace, refresh]);
  const reviewer = workspace && !!data?.reviewer;
  const reviewCount = data?.entries.filter((row) => row.pending).length ?? 0;
  const pending = reviewer && review;
  const listings = (data?.entries ?? []).filter((entry) => entry.pending === pending);
  async function decide(id: string, action: Decision) {
    if (busy) return;
    setBusy(true);
    setConfirm(undefined);
    try {
      await moderateArchive(id, action);
      setData(
        (current) =>
          current && { ...current, entries: current.entries.filter((entry) => entry.id !== id) },
      );
      toast(
        action === "approve"
          ? "Listing published"
          : action === "decline"
            ? "Listing declined"
            : "Listing deleted",
      );
      reload();
    } catch {
      toast("Couldn't update the listing. Please try again.", "danger");
      reload();
    } finally {
      setBusy(false);
    }
  }
  const [filters, setFilters] = useState<ArchiveFilters>(readArchiveFilters);
  const { search, type, listing } = filters;
  useEffect(() => {
    if (preview || workspace) return;
    const sync = () => setFilters(readArchiveFilters());
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [preview, workspace]);
  function update(next: ArchiveFilters) {
    if (!workspace) window.history.replaceState(window.history.state, "", archiveHash(next));
    setFilters(next);
  }
  const reset = () => update({ type: "all", search: "" });
  const query = search.trim().toLowerCase();
  const entries = preview
    ? listings.slice(0, 3)
    : listings.filter((entry) =>
        listing
          ? entry.id === listing
          : (type === "all" || entry.type === type) &&
            [
              entry.title,
              entry.organization,
              entry.location,
              entry.details,
              entry.source.label,
              entry.source.domain,
            ].some((text) => text.toLowerCase().includes(query)),
      );
  const Heading = preview ? "h2" : "h1";
  return (
    <section
      aria-labelledby="archive-title"
      className={preview ? "mx-auto max-w-[1200px] px-4 py-8 md:px-6" : undefined}
    >
      <p className="text-sm font-medium text-accent">
        {workspace ? "Public archive" : "No account needed"}
      </p>
      <Heading
        id="archive-title"
        className="mt-2 text-3xl font-semibold tracking-tight md:text-5xl"
      >
        Job and internship archive
      </Heading>
      <p className="mt-3 text-muted">
        Check each listing’s source for current openings and deadlines.
      </p>
      {!preview && (
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button className="w-full sm:w-auto" onClick={() => setForm(true)}>
            Submit a listing
          </Button>
          {reviewer && (
            <Segmented
              label="Archive view"
              className="w-full shrink-0 whitespace-nowrap sm:w-auto [&>button]:flex-auto"
              value={pending ? "review" : "live"}
              onChange={(value) => {
                setReview(value === "review");
                reset();
              }}
              options={[
                { value: "live", label: "Published" },
                { value: "review", label: `In review (${reviewCount})` },
              ]}
            />
          )}
        </div>
      )}
      {form && (
        <ArchiveForm
          close={() => setForm(false)}
          onSaved={() => {
            if (reviewer) {
              reset();
              setReview(true);
              reload();
            }
          }}
        />
      )}
      {reviewer && editing && (
        <ArchiveForm
          editing={editing}
          close={() => setEditing(undefined)}
          onSaved={() => {
            setEditing(undefined);
            toast("Listing updated");
            reload();
          }}
        />
      )}
      {failed && (
        <div className="mt-4 flex items-center gap-3">
          <p role="alert">Couldn't load the latest listings.</p>
          <Button variant="secondary" onClick={reload}>
            Retry
          </Button>
        </div>
      )}
      {!data && !failed && (
        <p role="status" className="mt-5 text-muted">
          Loading listings…
        </p>
      )}
      {data && !preview && !listing && (
        <>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <TextInput
              type="search"
              aria-label="Search jobs and internships"
              placeholder="Search roles, companies, locations or sources"
              className="max-w-md"
              value={search}
              onChange={(event) => update({ type, search: event.target.value })}
            />
            <Segmented<ArchiveFilters["type"]>
              label="Listing type"
              value={type}
              onChange={(value) => update({ type: value, search })}
              options={[
                { value: "all", label: "All" },
                { value: "internship", label: "Internships" },
                { value: "job", label: "Jobs" },
              ]}
            />
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span role="status" className="mr-auto text-sm text-muted">
              {entries.length} {entries.length === 1 ? "listing" : "listings"}
            </span>
            {!pending && (type !== "all" || search) && (
              <CopyLink hash={archiveHash(filters)} label="Copy results link" />
            )}
            {!pending && <CopyLink hash={archiveHash()} label="Copy full archive link" />}
          </div>
        </>
      )}
      {!preview && listing && (
        <Button className="mt-5" variant="secondary" onClick={reset}>
          View full archive
        </Button>
      )}
      {data && (
        <div className="card mt-5 divide-y divide-line px-4 md:px-6 wrap-anywhere">
          {entries.map(
            (
              {
                id,
                type,
                organization,
                title,
                location,
                details,
                url,
                source,
                submitterName,
                contributorName,
                hasImage,
                imageCount,
              },
              index,
            ) => (
              <details key={id} open={!preview && listing === id} className="group">
                <summary className="press flex cursor-pointer list-none items-center gap-3 rounded-xl py-5 md:gap-4 [&::-webkit-details-marker]:hidden">
                  <CompanyLogo name={organization} />
                  <span className="min-w-0 flex-1 md:flex md:items-center md:gap-6">
                    <span className="block flex-1">
                      <span className="flex flex-wrap items-center gap-2 font-semibold">
                        {title} <ApplicationTypeBadge type={type} />
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                        <span>{organization}</span>
                        <span className="inline-flex min-w-0 items-center gap-1.5 text-xs">
                          <PlatformIcon platform={source.platform} className="size-3.5 shrink-0" />
                          <span className="wrap-anywhere">Source: {source.label}</span>
                        </span>
                      </span>
                      {!pending && contributorName && (
                        <span className="mt-1 block text-xs text-muted">
                          Contributed by{" "}
                          <bdi className="font-semibold text-fg">{contributorName}</bdi>
                        </span>
                      )}
                    </span>
                    <span className="block text-sm text-muted md:w-60">{location}</span>
                  </span>
                  <span className="hidden text-sm font-medium sm:inline">Details</span>
                  <ChevronDown
                    aria-hidden
                    className="size-4 shrink-0 text-muted group-open:rotate-180"
                  />
                </summary>
                <div className="max-w-3xl pb-4 md:pl-[60px]">
                  {pending && submitterName && (
                    <p className="mb-2 text-sm text-muted">
                      Submitted by <bdi className="font-semibold text-fg">{submitterName}</bdi>
                    </p>
                  )}
                  <ArchiveDescription text={details} />
                  {hasImage && <ArchiveImage id={id} title={title} count={imageCount} />}
                  {pending && <p className="mt-3 text-sm text-muted">{url}</p>}
                  <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="press inline-flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-medium hover:underline"
                    >
                      Visit {organization}
                      {url.includes(".pdf") ? " (PDF)" : ""}{" "}
                      <ArrowUpRight aria-hidden className="size-4 text-accent" />
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                    {!pending && (
                      <CopyLink hash={archiveHash({ listing: id })} label="Copy listing link" />
                    )}
                    {reviewer && (
                      <>
                        <Button
                          variant="secondary"
                          disabled={busy}
                          onClick={() => setEditing(entries[index])}
                        >
                          <Pencil className="size-4" /> Edit
                        </Button>
                        {pending && (
                          <Button disabled={busy} onClick={() => decide(id, "approve")}>
                            Approve
                          </Button>
                        )}
                        <Button
                          disabled={busy}
                          variant="ghost"
                          className="text-red-500"
                          onClick={() =>
                            setConfirm({ id, title, action: pending ? "decline" : "delete" })
                          }
                        >
                          {pending ? "Decline" : "Delete"}
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </details>
            ),
          )}
          {!entries.length && (
            <div className="py-10 text-center">
              <p className="mb-3 font-medium">
                {listing
                  ? "This listing is unavailable"
                  : query || type !== "all"
                    ? "No matching listings"
                    : pending
                      ? "No listings awaiting review"
                      : "No published listings yet"}
              </p>
              {!listing && (query || type !== "all") && (
                <Button variant="secondary" onClick={reset}>
                  {type === "all" ? "Clear search" : "Reset filters"}
                </Button>
              )}
            </div>
          )}
        </div>
      )}
      {confirm && (
        <ConfirmDialog
          open
          title={confirm.action === "delete" ? "Delete listing?" : "Decline listing?"}
          body={
            "This will permanently remove “" +
            confirm.title +
            "” from the " +
            (confirm.action === "delete" ? "public archive." : "review queue.")
          }
          confirmLabel={confirm.action === "delete" ? "Delete" : "Decline"}
          onCancel={() => setConfirm(undefined)}
          onConfirm={() => decide(confirm.id, confirm.action)}
        />
      )}
      {preview && (
        <div className="mt-5 flex justify-center">
          <Button variant="secondary" onClick={() => navigate("archive")}>
            View full archive <ArrowRight className="size-4" />
          </Button>
        </div>
      )}
    </section>
  );
}

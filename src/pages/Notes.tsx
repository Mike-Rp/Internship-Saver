import { AnimatePresence, motion } from "motion/react";
import {
  Copy,
  CornerDownLeft,
  Ellipsis,
  ImageIcon,
  LayoutGrid,
  Link,
  List,
  Pencil,
  Pin,
  Plus,
  Search,
  StickyNote,
  Trash,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { isUrl, normalizeUrl, previewFor, uid, type Note } from "../lib/notes";
import { originFrom, useStore } from "../lib/store";
import useSubmissionGuard from "../lib/useSubmissionGuard";
import { NOTE_ATTACHMENT_LIMIT, selectScreenshots } from "../lib/screenshots";
import { LinkPreview } from "../components/NoteForm";
import SaveError from "../components/SaveError";
import { DeadlinePill, NotePlatformBadge, NoteStatusPill } from "../components/NoteBits";
import {
  Button,
  ConfirmDialog,
  cx,
  Favicon,
  IconButton,
  NotesIllustration,
  Segmented,
  spring,
} from "../components/ui";

type Filter = "all" | "toapply" | "applied" | "pinned";
const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "toapply", label: "To apply" },
  { value: "applied", label: "Applied" },
  { value: "pinned", label: "Pinned" },
];

function sortNotes(list: Note[]) {
  return [...list].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt - a.createdAt);
}

export default function Notes() {
  const { notes, openNoteForm, deleteNote, toast } = useStore();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const clearSearch = () => {
    setQ("");
    searchInput.current?.focus();
  };
  const resetFilter = () => {
    setFilter("all");
    searchInput.current?.focus();
  };
  const hasSearch = Boolean(q.trim());
  const hasFilter = filter !== "all";

  const searched = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return notes;
    return notes.filter((n) =>
      [n.title, n.body, n.company, n.position, ...n.links.map((l) => `${l.url} ${l.label ?? ""}`)]
        .join(" ")
        .toLowerCase()
        .includes(s),
    );
  }, [notes, q]);
  const match = (n: Note, f: Filter) => f === "all" || (f === "pinned" ? n.pinned : n.status === f);
  const shown = sortNotes(searched.filter((n) => match(n, filter)));
  const toDelete = notes.find((n) => n.id === confirmId);

  return (
    <div>
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-[32px] font-semibold md:text-[40px]">Notes</h1>
          <p className="mt-1 text-sm text-muted">Save places to apply, links, and screenshots.</p>
        </div>
        <Button
          onClick={(e) => openNoteForm(null, originFrom(e.currentTarget))}
          className="hidden sm:inline-flex"
        >
          <Plus className="size-4" strokeWidth={2.25} /> New note
        </Button>
      </div>

      <QuickCapture
        onCreated={(id) => (
          setFresh(id),
          setFilter((f) => (f === "applied" || f === "pinned" ? "all" : f))
        )}
      />

      <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
          <input
            ref={searchInput}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search notes, companies, links"
            aria-label="Search notes"
            className="h-11 w-full rounded-[12px] border border-line bg-card pr-11 pl-10 text-[15px] outline-none transition-[border-color,box-shadow] placeholder:text-muted/70 hover:border-fg/20 focus:border-accent focus:shadow-[0_0_0_4px_var(--accent-soft)]"
          />
          {q && (
            <button
              onClick={clearSearch}
              aria-label="Clear search"
              className="press absolute top-0 right-0 flex size-11 items-center justify-center text-muted hover:text-fg"
            >
              <span className="flex size-5 items-center justify-center rounded-full bg-fg/10">
                <X className="size-3" />
              </span>
            </button>
          )}
        </div>
        <Segmented
          value={view}
          onChange={setView}
          className="md:w-[200px]"
          options={[
            { value: "grid", label: "Grid", icon: <LayoutGrid className="size-4" /> },
            { value: "list", label: "List", icon: <List className="size-4" /> },
          ]}
        />
      </div>

      <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        {FILTERS.map((f) => {
          const active = filter === f.value;
          return (
            <button
              key={f.value}
              onClick={() => setFilter(f.value)}
              aria-pressed={active}
              className={cx(
                "press relative flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium",
                active
                  ? "border-transparent text-bg"
                  : "border-line bg-card text-muted hover:text-fg",
              )}
            >
              {active && (
                <motion.span
                  layoutId="note-chip"
                  transition={spring}
                  className="absolute inset-0 rounded-full bg-fg"
                />
              )}
              {f.value === "pinned" && <Pin className="relative size-3.5" />}
              <span className="relative">{f.label}</span>
              <span
                className={cx(
                  "relative text-xs tabular-nums",
                  active ? "text-bg/70" : "text-muted/80",
                )}
              >
                {searched.filter((n) => match(n, f.value)).length}
              </span>
            </button>
          );
        })}
      </div>

      {shown.length === 0 ? (
        <motion.section
          aria-labelledby="notes-empty-title"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={spring}
          className="card mt-5 flex flex-col items-center px-6 py-14 text-center"
        >
          <NotesIllustration />
          <h2 id="notes-empty-title" className="mt-6 text-xl font-semibold">
            {notes.length ? "No matching notes" : "No notes yet"}
          </h2>
          <p className="mt-2 max-w-[340px] text-[15px] text-muted">
            {!notes.length
              ? "Save an opportunity, link or screenshot to come back to later."
              : hasSearch && hasFilter
                ? "No notes match this search and filter. Clear the search or reset the filter."
                : hasSearch
                  ? "Try another title, company or link, or clear your search."
                  : "None of your notes match this filter. Reset it to see all your notes."}
          </p>
          <div className="mt-6 flex w-full flex-col justify-center gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
            {notes.length > 0 && hasSearch && <Button onClick={clearSearch}>Clear search</Button>}
            {notes.length > 0 && hasFilter && (
              <Button variant={hasSearch ? "secondary" : "primary"} onClick={resetFilter}>
                Reset filter
              </Button>
            )}
            {!notes.length && (
              <Button onClick={(e) => openNoteForm(null, originFrom(e.currentTarget))}>
                <Plus className="size-4" /> New note
              </Button>
            )}
          </div>
        </motion.section>
      ) : view === "grid" ? (
        <div className="mt-5 columns-1 gap-4 sm:columns-2 xl:columns-3">
          <AnimatePresence initial={false}>
            {shown.map((n, i) => (
              <NoteCard
                key={n.id}
                note={n}
                index={i}
                fresh={fresh === n.id}
                onDelete={() => setConfirmId(n.id)}
              />
            ))}
          </AnimatePresence>
        </div>
      ) : (
        <ul className="card mt-5 flex flex-col p-2 md:p-3">
          <AnimatePresence initial={false}>
            {shown.map((n, i) => (
              <NoteRow key={n.id} note={n} index={i} onDelete={() => setConfirmId(n.id)} />
            ))}
          </AnimatePresence>
        </ul>
      )}

      {/* Mobile: floating new-note button above the tab bar */}
      <motion.button
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", bounce: 0.3, duration: 0.5, delay: 0.2 }}
        onClick={(e) => openNoteForm(null, originFrom(e.currentTarget))}
        aria-label="New note"
        className="press fixed right-4 bottom-[calc(env(safe-area-inset-bottom)+84px)] z-30 flex h-14 items-center gap-2 rounded-full bg-fg pr-5 pl-4 font-semibold text-bg shadow-float sm:hidden"
      >
        <StickyNote className="size-5" strokeWidth={1.9} /> New note
      </motion.button>

      <ConfirmDialog
        open={!!toDelete}
        title="Delete this note?"
        body={`"${toDelete?.title ?? ""}" and its links and screenshots will be removed. This can't be undone.`}
        confirmLabel="Delete"
        onCancel={() => setConfirmId(null)}
        onConfirm={async () => {
          if (!toDelete || !(await deleteNote(toDelete.id))) return;
          setConfirmId(null);
          toast("Note deleted", "danger");
        }}
      />
    </div>
  );
}

function QuickCapture({ onCreated }: { onCreated: (id: string) => void }) {
  const { addNote, toast, saving } = useStore();
  const [text, setText] = useState("");
  const textRef = useRef("");
  const submission = useSubmissionGuard();
  const busy = saving || submission.pending;
  const [focused, setFocused] = useState(false);
  const looksLikeUrl = isUrl(text);
  const [saveFailed, setSaveFailed] = useState(false);
  const [screenshotFailed, setScreenshotFailed] = useState(false);
  const pendingScreenshots = useRef<File[]>([]);

  const create = async () => {
    if (saving || submission.isLocked()) return;
    const t = textRef.current.trim();
    if (!t) return;
    await submission.run(async () => {
      try {
        let id: string | null;
        if (isUrl(t)) {
          const p = previewFor(t);
          id = await addNote({
            title: p.title,
            platform: p.platform,
            body: "",
            links: [{ id: uid(), url: normalizeUrl(t) }],
            images: [],
            reminder: false,
            status: "toapply",
            pinned: false,
          });
          if (!id) {
            setSaveFailed(true);
            return false;
          }
          toast("Link saved");
        } else {
          const [first, ...rest] = t.split(/\n/);
          const title = first.length > 64 ? first.slice(0, 61).trimEnd() + "…" : first;
          id = await addNote({
            title,
            platform: "other",
            body: first.length > 64 || rest.length ? t : "",
            links: [],
            images: [],
            reminder: false,
            status: "toapply",
            pinned: false,
          });
          if (!id) {
            setSaveFailed(true);
            return false;
          }
          toast("Note saved");
        }
        setSaveFailed(false);
        textRef.current = "";
        setText("");
        onCreated(id);
        return true;
      } catch {
        setSaveFailed(true);
        toast("Your note was not saved. Your text is still here—please try again.", "danger");
        return false;
      }
    });
  };

  const saveScreenshots = async (files: File[]) => {
    if (!files.length || saving || submission.isLocked()) return;
    await submission.run(async () => {
      const previews: string[] = [];
      try {
        for (const file of files) previews.push(URL.createObjectURL(file));
        const id = await addNote({
          title: "Screenshot",
          platform: "other",
          body: "",
          links: [],
          images: previews,
          reminder: false,
          status: "toapply",
          pinned: false,
        });
        if (!id) {
          pendingScreenshots.current = files;
          setScreenshotFailed(true);
          return false;
        }
        pendingScreenshots.current = [];
        setScreenshotFailed(false);
        toast("Screenshot saved");
        onCreated(id);
        return true;
      } catch {
        pendingScreenshots.current = files;
        setScreenshotFailed(true);
        toast(
          "Your screenshot note was not saved. Your images are still here—please try again.",
          "danger",
        );
        return false;
      } finally {
        previews.forEach((preview) => URL.revokeObjectURL(preview));
      }
    });
  };

  return (
    <div
      className={cx(
        "card mt-6 p-2 transition-shadow duration-200",
        focused && "shadow-[0_0_0_4px_var(--accent-soft),var(--shadow)]",
      )}
    >
      <div className="flex items-center gap-2">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-accent-soft text-accent">
          {looksLikeUrl ? (
            <Link className="size-[18px]" />
          ) : (
            <StickyNote className="size-[18px]" strokeWidth={1.75} />
          )}
        </span>
        <input
          value={text}
          disabled={busy}
          onChange={(e) => {
            textRef.current = e.target.value;
            setText(e.target.value);
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
            e.preventDefault();
            if (!e.repeat) void create();
          }}
          onPaste={async (e) => {
            const files = [...e.clipboardData.files];
            if (!files.length) return;
            e.preventDefault();
            if (saving || submission.isLocked()) return;
            if (pendingScreenshots.current.length) {
              toast(
                "Your screenshot note is still unsaved. Use Retry screenshot save before pasting another image.",
                "neutral",
              );
              return;
            }
            const { accepted, error } = selectScreenshots(files, 0, NOTE_ATTACHMENT_LIMIT);
            if (error) toast(error, "danger");
            if (!accepted.length) return;
            await saveScreenshots(accepted);
          }}
          placeholder="Paste a link or type a note…"
          aria-label="Quick capture"
          enterKeyHint="done"
          className="h-11 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted/80"
        />
        <AnimatePresence>
          {text.trim() && (
            <motion.button
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={spring}
              onClick={create}
              disabled={busy}
              className="press flex h-10 shrink-0 items-center gap-1.5 rounded-[12px] bg-accent px-3.5 text-sm font-semibold text-white hover:bg-accent-hover"
            >
              <span className="hidden sm:inline">Save</span> <CornerDownLeft className="size-4" />
            </motion.button>
          )}
        </AnimatePresence>
      </div>
      {saveFailed && text.trim() && (
        <div className="mt-2">
          <SaveError
            busy={busy}
            onRetry={create}
            message="Your note was not saved. Your text is still here. Edit it or retry to save."
          />
        </div>
      )}
      {screenshotFailed && (
        <div className="mt-2">
          <SaveError
            busy={busy}
            onRetry={() => saveScreenshots(pendingScreenshots.current)}
            retryLabel="Retry screenshot save"
            message="Your screenshot note was not saved. Your pasted images are still here. Retry to save them."
          />
        </div>
      )}
      <AnimatePresence initial={false}>
        {looksLikeUrl && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={spring}
            className="overflow-hidden"
          >
            <LinkPreview url={text} className="mt-2" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function NoteMenu({
  note,
  onDelete,
  className,
}: {
  note: Note;
  onDelete: () => void;
  className?: string;
}) {
  const { openNoteForm, togglePin, duplicateNote, toast } = useStore();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", off);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", off);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  const item =
    "press flex h-11 w-full items-center gap-2.5 rounded-[10px] px-3 text-left text-sm font-medium hover:bg-fg/5";
  return (
    <div ref={ref} className={cx("relative", className)} onClick={(e) => e.stopPropagation()}>
      <IconButton
        label="More actions"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cx("size-10 text-muted hover:text-fg", open && "bg-fg/5 text-fg")}
      >
        <Ellipsis className="size-[18px]" />
      </IconButton>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, scale: 0.85, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.85, y: -4 }}
            transition={{ type: "spring", bounce: 0, duration: 0.3 }}
            style={{ transformOrigin: "top right" }}
            className="absolute top-11 right-0 z-30 w-48 rounded-[16px] border border-line bg-card p-1.5 shadow-float"
          >
            <button
              role="menuitem"
              className={item}
              onClick={(e) => (setOpen(false), openNoteForm(note.id, originFrom(e.currentTarget)))}
            >
              <Pencil className="size-4 text-muted" /> Edit
            </button>
            <button
              role="menuitem"
              className={item}
              onClick={async () => {
                setOpen(false);
                if (await togglePin(note.id))
                  toast(note.pinned ? "Unpinned" : "Pinned to top", "neutral");
              }}
            >
              <Pin className="size-4 text-muted" /> {note.pinned ? "Unpin" : "Pin"}
            </button>
            <button
              role="menuitem"
              className={item}
              onClick={async () => {
                setOpen(false);
                if (await duplicateNote(note.id)) toast("Note duplicated", "neutral");
              }}
            >
              <Copy className="size-4 text-muted" /> Duplicate
            </button>
            <div className="my-1 h-px bg-line" />
            <button
              role="menuitem"
              className={cx(item, "text-red-600 hover:bg-red-500/10 dark:text-red-400")}
              onClick={() => (setOpen(false), onDelete())}
            >
              <Trash className="size-4" /> Delete
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function NoteCard({
  note,
  index,
  fresh,
  onDelete,
}: {
  note: Note;
  index: number;
  fresh: boolean;
  onDelete: () => void;
}) {
  const { openNoteDetail, togglePin } = useStore();
  const thumbs = note.images.slice(0, 3);
  const extra = note.images.length - 3;
  const linkOnly = !note.body && !note.images.length && note.links.length > 0;
  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: fresh ? 0.94 : 1 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94 }}
      transition={{
        type: "spring",
        bounce: fresh ? 0.2 : 0,
        duration: 0.55,
        delay: fresh ? 0 : Math.min(index, 9) * 0.04,
      }}
      className="relative mb-4 break-inside-avoid has-[[role=menu]]:z-30"
    >
      <article
        onClick={(e) => openNoteDetail(note.id, originFrom(e.currentTarget))}
        className={cx(
          "group relative cursor-pointer rounded-[24px] has-[[role=menu]]:z-30 border bg-card p-4 shadow-card transition-[transform,box-shadow,border-color] duration-300 ease-[var(--ease-spring)] hover:-translate-y-1 hover:shadow-float active:scale-[0.985] active:duration-75 md:p-5",
          fresh ? "border-accent" : note.pinned ? "border-accent/30" : "border-line",
        )}
      >
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <NotePlatformBadge platform={note.platform} />
              <NoteStatusPill status={note.status} />
            </div>
            <h3 className="mt-3 text-[17px] leading-snug font-semibold tracking-[-0.015em]">
              <button
                onClick={(e) => (
                  e.stopPropagation(),
                  openNoteDetail(note.id, originFrom(e.currentTarget))
                )}
                className="text-left focus-visible:underline"
              >
                {note.title}
              </button>
            </h3>
          </div>
          <div className="-mt-1 -mr-1 flex items-center">
            <IconButton
              label={note.pinned ? "Unpin note" : "Pin note"}
              onClick={(e) => (e.stopPropagation(), togglePin(note.id))}
              className={cx(
                "size-10",
                note.pinned
                  ? "text-accent"
                  : "text-muted opacity-100 hover:text-fg md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100",
              )}
            >
              <Pin className={cx("size-4", note.pinned && "fill-current")} />
            </IconButton>
            <NoteMenu note={note} onDelete={onDelete} />
          </div>
        </div>

        {note.body && (
          <p className="mt-2 line-clamp-3 text-[14px] leading-relaxed text-muted">{note.body}</p>
        )}

        {linkOnly && <LinkPreview url={note.links[0].url} className="mt-3" />}

        {thumbs.length > 0 && (
          <div
            className={cx(
              "mt-3 grid gap-1.5",
              thumbs.length === 1
                ? "grid-cols-1"
                : thumbs.length === 2
                  ? "grid-cols-2"
                  : "grid-cols-3",
            )}
          >
            {thumbs.map((src, i) => (
              <div
                key={src + i}
                className={cx(
                  "relative overflow-hidden rounded-[12px] border border-line bg-subtle",
                  thumbs.length === 1 ? "aspect-[16/9]" : "aspect-[4/3]",
                )}
              >
                <img src={src} alt="" className="size-full object-cover" />
                {i === 2 && extra > 0 && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/55 text-sm font-semibold text-white backdrop-blur-[2px]">
                    +{extra} more
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {(note.links.length > (linkOnly ? 1 : 0) || note.deadline) && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {note.links.slice(linkOnly ? 1 : 0, 3).map((l) => {
              const p = previewFor(l.url);
              return (
                <a
                  key={l.id}
                  href={normalizeUrl(l.url) || undefined}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="press inline-flex h-8 max-w-full items-center gap-1.5 rounded-full border border-line bg-subtle/60 pr-3 pl-1.5 text-xs font-medium hover:border-fg/20 hover:bg-subtle"
                >
                  <Favicon url={l.url} size={20} className="rounded-full" />
                  <span className="truncate">{p.domain}</span>
                </a>
              );
            })}
            {note.links.length > 3 && (
              <span className="text-xs text-muted">+{note.links.length - 3}</span>
            )}
            <DeadlinePill
              iso={note.deadline}
              done={note.status === "applied"}
              className="ml-auto"
            />
          </div>
        )}
      </article>
    </motion.div>
  );
}

function NoteRow({ note, index, onDelete }: { note: Note; index: number; onDelete: () => void }) {
  const { openNoteDetail } = useStore();
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ type: "spring", bounce: 0, duration: 0.45, delay: Math.min(index, 10) * 0.03 }}
      className="relative flex items-center gap-1 rounded-[16px] hover:bg-fg/[0.035] has-[[role=menu]]:z-30"
    >
      <button
        onClick={(e) => openNoteDetail(note.id, originFrom(e.currentTarget))}
        className="press flex min-w-0 flex-1 items-center gap-3 p-3 text-left"
      >
        <span
          className={cx(
            "flex size-10 shrink-0 items-center justify-center rounded-[12px]",
            note.pinned ? "bg-accent-soft text-accent" : "bg-subtle text-muted",
          )}
        >
          {note.pinned ? (
            <Pin className="size-4 fill-current" />
          ) : (
            <StickyNote className="size-4" strokeWidth={1.75} />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold tracking-[-0.01em]">{note.title}</p>
          <div className="mt-1 flex items-center gap-2 text-xs text-muted">
            <NotePlatformBadge platform={note.platform} className="h-5 border-0 px-0" />
            {note.links.length > 0 && (
              <span className="flex items-center gap-1">
                <Link className="size-3" /> {note.links.length}
              </span>
            )}
            {note.images.length > 0 && (
              <span className="flex items-center gap-1">
                <ImageIcon className="size-3" /> {note.images.length}
              </span>
            )}
          </div>
        </div>
        <div className="hidden items-center gap-1.5 sm:flex">
          <DeadlinePill iso={note.deadline} done={note.status === "applied"} />
          <NoteStatusPill status={note.status} />
        </div>
        <NoteStatusPill status={note.status} className="sm:hidden" />
      </button>
      <NoteMenu note={note} onDelete={onDelete} className="mr-1" />
    </motion.li>
  );
}

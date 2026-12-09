import { AnimatePresence, motion } from "motion/react";
import { Check, Copy, ImagePlus, Plus, X } from "lucide-react";
import { useEffect, useRef, useState, type DragEvent } from "react";
import {
  isUrl,
  normalizeUrl,
  NOTE_PLATFORM_LABEL,
  NOTE_PLATFORMS,
  previewFor,
  uid,
  type Note,
  type NoteLink,
  type NotePlatform,
} from "../lib/notes";
import { useStore } from "../lib/store";
import useImagePreviews from "../lib/useImagePreviews";
import useSubmissionGuard from "../lib/useSubmissionGuard";
import {
  NOTE_ATTACHMENT_LIMIT,
  SCREENSHOT_ACCEPT,
  SCREENSHOT_HINT,
  selectScreenshots,
} from "../lib/screenshots";
import DatePicker from "./DatePicker";
import AttachmentCount from "./AttachmentCount";
import Lightbox from "./Lightbox";
import {
  Button,
  ConfirmDialog,
  cx,
  Favicon,
  Field,
  IconButton,
  inputCls,
  PlatformIcon,
  Segmented,
  spring,
  Surface,
  Switch,
  TextInput,
} from "./ui";

type Draft = Omit<Note, "id" | "createdAt">;
const blank = (): Draft => ({
  title: "",
  platform: "jobstreet",
  company: "",
  position: "",
  body: "",
  links: [],
  images: [],
  deadline: "",
  reminder: false,
  status: "toapply",
  pinned: false,
});

function draftSnapshot(draft: Draft, linkUrl = "", linkLabel = "") {
  return JSON.stringify({
    ...draft,
    company: draft.company ?? "",
    position: draft.position ?? "",
    deadline: draft.deadline ?? "",
    linkUrl,
    linkLabel,
  });
}

export function LinkPreview({ url, className }: { url: string; className?: string }) {
  const p = previewFor(url);
  return (
    <div
      className={cx(
        "flex items-center gap-3 rounded-[14px] border border-line bg-subtle/60 p-2.5",
        className,
      )}
    >
      <Favicon url={url} size={32} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{p.title}</p>
        <p className="truncate text-xs text-muted">{p.domain}</p>
      </div>
    </div>
  );
}

export default function NoteForm() {
  const { noteForm, closeNoteForm, notes, addNote, updateNote, toast, saving } = useStore();
  const imagePreview = useImagePreviews(noteForm.open);
  const submission = useSubmissionGuard(true);
  const busy = saving || submission.pending;
  const editing = noteForm.id ? notes.find((n) => n.id === noteForm.id) : undefined;
  const [d, setD] = useState<Draft>(blank);
  const [titleError, setTitleError] = useState<string>();
  const [linkUrl, setLinkUrl] = useState("");
  const [linkLabel, setLinkLabel] = useState("");
  const [linkError, setLinkError] = useState<string>();
  const [loading, setLoading] = useState<string[]>([]);
  const [imageError, setImageError] = useState("");
  const [dropping, setDropping] = useState(false);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const snapshot = useRef(draftSnapshot(blank()));
  const fileRef = useRef<HTMLInputElement>(null);
  const imageList = useRef<string[]>([]);

  const requestClose = () => {
    if (saving || submission.isLocked() || confirmDiscard) return;
    if (draftSnapshot(d, linkUrl, linkLabel) !== snapshot.current) setConfirmDiscard(true);
    else closeNoteForm();
  };

  useEffect(() => {
    if (!noteForm.open) return;
    submission.reset();
    const initial = editing ? { ...blank(), ...editing } : blank();
    setD(initial);
    imageList.current = initial.images;
    snapshot.current = draftSnapshot(initial);
    setConfirmDiscard(false);
    setTitleError(undefined);
    setLinkUrl("");
    setLinkLabel("");
    setLinkError(undefined);
    setImageError("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noteForm.open, noteForm.id]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    if (k === "images") imageList.current = v as string[];
    setD((x) => ({ ...x, [k]: v }));
  };

  const addImages = (files: File[]) => {
    const { accepted, error } = selectScreenshots(
      files,
      imageList.current.length,
      NOTE_ATTACHMENT_LIMIT,
    );
    setImageError(error);
    const imgs = accepted.map(imagePreview);
    if (!imgs.length) return 0;
    const images = [...imageList.current, ...imgs];
    imageList.current = images;
    setD((x) => ({ ...x, images }));
    // Local previews are instant; the shimmer mimics an upload so the state is visible.
    setLoading((l) => [...l, ...imgs]);
    imgs.forEach((src, i) =>
      setTimeout(() => setLoading((l) => l.filter((x) => x !== src)), 650 + i * 180),
    );
    return imgs.length;
  };

  // Cmd/Ctrl+V anywhere in the form pastes screenshots.
  useEffect(() => {
    if (!noteForm.open) return;
    const onPaste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])];
      if (files.length) {
        e.preventDefault();
        const added = addImages(files);
        if (added) toast(added > 1 ? `${added} images pasted` : "Image pasted", "neutral");
      }
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noteForm.open]);

  const addLink = () => {
    if (!linkUrl.trim()) return;
    if (!isUrl(linkUrl)) {
      setLinkError("That doesn’t look like a link yet.");
      return;
    }
    const l: NoteLink = {
      id: uid(),
      url: normalizeUrl(linkUrl),
      label: linkLabel.trim() || undefined,
    };
    setD((x) => {
      const detected = previewFor(l.url).platform;
      // First link can suggest the platform for a fresh note.
      const platform = !x.links.length && !editing ? detected : x.platform;
      return { ...x, platform, links: [...x.links, l] };
    });
    setLinkUrl("");
    setLinkLabel("");
    setLinkError(undefined);
  };

  const copy = async (l: NoteLink) => {
    try {
      await navigator.clipboard.writeText(l.url.replace(/^mailto:/, ""));
    } catch {
      toast("Could not copy the link. Copy it manually or allow clipboard access.", "danger");
      return;
    }
    setCopied(l.id);
    setTimeout(() => setCopied(null), 1400);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDropping(false);
    addImages([...e.dataTransfer.files]);
  };

  const save = async () => {
    if (saving || submission.isLocked()) return;
    if (linkUrl.trim() && !isUrl(linkUrl)) {
      setLinkError("That doesn’t look like a link yet.");
      document.getElementById("n-link-url")?.focus();
      return;
    }
    let title = d.title.trim();
    if (!title && (d.position?.trim() || d.company?.trim()))
      title = [d.position?.trim(), d.company?.trim()].filter(Boolean).join(" at ");
    if (!title) {
      setTitleError("Give this note a title.");
      document.getElementById("n-title")?.focus();
      return;
    }
    // Include a typed-but-not-added link so nothing is lost.
    const pending =
      linkUrl.trim() && isUrl(linkUrl)
        ? [{ id: uid(), url: normalizeUrl(linkUrl), label: linkLabel.trim() || undefined }]
        : [];
    const clean: Draft = {
      ...d,
      title,
      links: [...d.links, ...pending],
      deadline: d.deadline || undefined,
      reminder: !!d.deadline && d.reminder,
    };
    await submission.run(async () => {
      try {
        if (editing) {
          if (!(await updateNote(editing.id, clean))) return false;
        } else if (!(await addNote(clean))) return false;
        toast("Note saved");
        closeNoteForm();
        return true;
      } catch {
        toast("Could not save the note. Your changes are still here—please try again.", "danger");
        return false;
      }
    });
  };

  return (
    <Surface
      open={noteForm.open}
      onClose={requestClose}
      origin={noteForm.origin}
      label={editing ? "Edit note" : "New note"}
      width={640}
      z={75}
    >
      <div className="flex shrink-0 items-center justify-between px-5 pt-1 pb-3 md:px-6 md:pt-5">
        <div>
          <h2 className="text-xl font-semibold">{editing ? "Edit note" : "New note"}</h2>
          <p className="text-[13px] text-muted">Somewhere to apply, a link, a screenshot.</p>
        </div>
        <IconButton label="Close" onClick={requestClose} disabled={busy} className="bg-fg/5">
          <X className="size-[18px]" />
        </IconButton>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6 md:px-6">
        <div className="flex flex-col gap-5">
          <Field label="Title" htmlFor="n-title" error={titleError}>
            <TextInput
              id="n-title"
              value={d.title}
              onChange={(e) => {
                set("title", e.target.value);
                setTitleError(undefined);
              }}
              error={titleError}
              placeholder={
                d.position || d.company
                  ? [d.position, d.company].filter(Boolean).join(" at ")
                  : "e.g. UX/UI Intern at Pixelcraft"
              }
            />
          </Field>

          <Field label="Where to apply">
            <div role="radiogroup" className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
              {NOTE_PLATFORMS.map((p) => {
                const active = d.platform === p;
                return (
                  <button
                    key={p}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => set("platform", p as NotePlatform)}
                    className={cx(
                      "press relative flex min-h-[60px] flex-col items-center justify-center gap-1.5 rounded-[14px] border px-1 text-[11px] font-medium",
                      active
                        ? "border-accent text-fg"
                        : "border-line text-muted hover:border-fg/20 hover:text-fg",
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="note-platform"
                        transition={spring}
                        className="absolute inset-0 rounded-[13px] bg-accent-soft"
                      />
                    )}
                    <PlatformIcon
                      platform={p}
                      className={cx("relative size-5", active && "text-accent")}
                    />
                    <span className="relative text-center leading-tight">
                      {p === "website" ? "Website" : NOTE_PLATFORM_LABEL[p]}
                    </span>
                  </button>
                );
              })}
            </div>
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Company" htmlFor="n-company" optional>
              <TextInput
                id="n-company"
                value={d.company}
                onChange={(e) => set("company", e.target.value)}
                placeholder="e.g. Pixelcraft Studio"
              />
            </Field>
            <Field label="Position" htmlFor="n-position" optional>
              <TextInput
                id="n-position"
                value={d.position}
                onChange={(e) => set("position", e.target.value)}
                placeholder="e.g. UX/UI Intern"
              />
            </Field>
          </div>

          <Field label="Notes" htmlFor="n-body" optional>
            <textarea
              id="n-body"
              rows={4}
              value={d.body}
              onChange={(e) => set("body", e.target.value)}
              placeholder="Requirements, who to contact, what to prepare…"
              className={cx(inputCls(), "h-auto py-2.5 leading-relaxed")}
            />
          </Field>

          {/* Links */}
          <Field label="Links" optional error={linkError}>
            <div className="flex flex-col gap-2">
              <AnimatePresence initial={false}>
                {d.links.map((l) => {
                  const p = previewFor(l.url);
                  return (
                    <motion.div
                      key={l.id}
                      layout
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      transition={spring}
                      className="flex items-center gap-3 rounded-[14px] border border-line p-1.5 pl-2.5"
                    >
                      <Favicon url={l.url} size={28} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{l.label || p.title}</p>
                        <p className="truncate text-xs text-muted">{p.domain}</p>
                      </div>
                      <IconButton
                        label="Copy link"
                        onClick={() => copy(l)}
                        className="size-10 text-muted hover:text-fg"
                      >
                        {copied === l.id ? (
                          <Check className="size-4 text-emerald-600" />
                        ) : (
                          <Copy className="size-4" />
                        )}
                      </IconButton>
                      <IconButton
                        label="Remove link"
                        onClick={() =>
                          set(
                            "links",
                            d.links.filter((x) => x.id !== l.id),
                          )
                        }
                        className="size-10 text-muted hover:text-red-600"
                      >
                        <X className="size-4" />
                      </IconButton>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
              <div className="flex flex-col gap-2 sm:flex-row">
                <TextInput
                  id="n-link-url"
                  aria-label="Link URL"
                  value={linkUrl}
                  inputMode="url"
                  onChange={(e) => {
                    setLinkUrl(e.target.value);
                    setLinkError(undefined);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addLink();
                    }
                  }}
                  placeholder="Paste a URL"
                  error={linkError}
                  className="sm:flex-[1.4]"
                />
                <div className="flex gap-2 sm:flex-1">
                  <TextInput
                    aria-label="Link label"
                    value={linkLabel}
                    onChange={(e) => setLinkLabel(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addLink())}
                    placeholder="Label (optional)"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={addLink}
                    disabled={!linkUrl.trim()}
                    aria-label="Add link"
                    className="w-11 shrink-0 px-0"
                  >
                    <Plus className="size-4" />
                  </Button>
                </div>
              </div>
              <AnimatePresence initial={false}>
                {isUrl(linkUrl) && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={spring}
                    className="overflow-hidden"
                  >
                    <LinkPreview url={linkUrl} />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </Field>

          {/* Images */}
          <Field label="Screenshots / images" optional hint={SCREENSHOT_HINT} error={imageError}>
            <AttachmentCount count={d.images.length} limit={NOTE_ATTACHMENT_LIMIT} />
            <input
              ref={fileRef}
              type="file"
              accept={SCREENSHOT_ACCEPT}
              multiple
              hidden
              onChange={(e) => (addImages([...(e.target.files ?? [])]), (e.target.value = ""))}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDropping(true);
              }}
              onDragLeave={() => setDropping(false)}
              onDrop={onDrop}
              className={cx(
                "press flex flex-col items-center justify-center gap-2 rounded-[18px] border-2 border-dashed px-6 py-8 text-center transition-colors",
                dropping
                  ? "border-accent bg-accent-soft"
                  : "border-line hover:border-fg/20 hover:bg-fg/[0.02]",
              )}
            >
              <span
                className={cx(
                  "flex size-11 items-center justify-center rounded-full transition-colors",
                  dropping ? "bg-accent text-white" : "bg-subtle text-muted",
                )}
              >
                <ImagePlus className="size-5" strokeWidth={1.75} />
              </span>
              <span className="text-sm font-medium">
                {dropping ? "Drop to add" : "Drop screenshots here, click to upload"}
              </span>
              <span className="text-xs text-muted">
                or paste with{" "}
                <kbd className="rounded-[5px] border border-line bg-card px-1 font-sans">⌘</kbd>/
                <kbd className="rounded-[5px] border border-line bg-card px-1 font-sans">Ctrl</kbd>{" "}
                + <kbd className="rounded-[5px] border border-line bg-card px-1 font-sans">V</kbd>
              </span>
            </button>
            {d.images.length > 0 && (
              <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
                <AnimatePresence initial={false}>
                  {d.images.map((src, i) => {
                    const isLoading = loading.includes(src);
                    return (
                      <motion.div
                        key={src}
                        layout
                        initial={{ opacity: 0, scale: 0.85 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.85 }}
                        transition={spring}
                        className="relative aspect-[4/3] overflow-hidden rounded-[12px] border border-line bg-subtle"
                      >
                        <button
                          type="button"
                          onClick={() => !isLoading && setLightbox(i)}
                          className="size-full"
                          aria-label={`Open image ${i + 1}`}
                        >
                          <img
                            src={src}
                            alt=""
                            className={cx(
                              "size-full object-cover transition-opacity duration-300",
                              isLoading ? "opacity-0" : "opacity-100",
                            )}
                          />
                        </button>
                        {isLoading && (
                          <div className="absolute inset-0 overflow-hidden bg-subtle">
                            <motion.div
                              className="absolute inset-y-0 w-2/3 bg-gradient-to-r from-transparent via-fg/[0.07] to-transparent"
                              initial={{ x: "-100%" }}
                              animate={{ x: "200%" }}
                              transition={{ duration: 1, repeat: Infinity, ease: "easeInOut" }}
                            />
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            set(
                              "images",
                              d.images.filter((x) => x !== src),
                            )
                          }
                          aria-label={`Remove image ${i + 1}`}
                          className="press absolute top-0 right-0 flex size-11 items-start justify-end p-1.5"
                        >
                          <span className="flex size-6 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur">
                            <X className="size-3.5" />
                          </span>
                        </button>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Deadline" htmlFor="n-deadline" optional>
              <DatePicker
                id="n-deadline"
                value={d.deadline ?? ""}
                onChange={(value) => set("deadline", value)}
              />
            </Field>
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium">Reminder</span>
              <div
                className={cx(
                  "flex h-11 items-center justify-between rounded-[12px] border border-line pl-3.5",
                  !d.deadline && "opacity-50",
                )}
              >
                <span className="text-sm text-muted">
                  {d.deadline ? "Remind me the day before" : "Set a deadline first"}
                </span>
                <Switch
                  label="Deadline reminder"
                  checked={!!d.deadline && d.reminder}
                  onChange={(v) => d.deadline && set("reminder", v)}
                />
              </div>
            </div>
          </div>

          <Field label="Status">
            <Segmented
              value={d.status}
              onChange={(v) => set("status", v)}
              options={[
                {
                  value: "toapply",
                  label: "To apply",
                  icon: <span className="size-2 rounded-full bg-accent" />,
                },
                {
                  value: "applied",
                  label: "Applied",
                  icon: <span className="size-2 rounded-full bg-emerald-500" />,
                },
              ]}
            />
          </Field>
        </div>
      </div>

      <div className="flex shrink-0 gap-2 border-t border-line px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)] md:justify-end md:px-6 md:pb-4">
        <Button
          variant="secondary"
          onClick={requestClose}
          disabled={busy}
          className="flex-1 md:flex-none"
        >
          Cancel
        </Button>
        <Button onClick={save} disabled={busy} className="flex-1 md:flex-none md:px-6">
          Save note
        </Button>
      </div>
      <Lightbox images={d.images} index={lightbox} onChange={setLightbox} />
      <ConfirmDialog
        open={noteForm.open && confirmDiscard}
        title="Discard changes?"
        body="Your note has unsaved changes. Discard them or keep editing."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={() => {
          if (saving || submission.isLocked()) return;
          setConfirmDiscard(false);
          closeNoteForm();
        }}
      />
    </Surface>
  );
}

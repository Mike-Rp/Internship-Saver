import { useEffect, useRef, useState, type FormEvent } from "react";
import { ImagePlus, ScanText, X } from "lucide-react";
import Lightbox from "./Lightbox";
import AttachmentCount from "./AttachmentCount";
import ScreenshotThumbnail from "./ScreenshotThumbnail";
import {
  APPLICATION_ATTACHMENT_LIMIT as limit,
  selectScreenshots,
  SCREENSHOT_ACCEPT,
  SCREENSHOT_HINT,
} from "../lib/screenshots";
import { listingImage } from "../lib/listingImage";
import { listingHints } from "../lib/listingText";
import type { ArchiveEntry } from "../lib/archive";
import { editArchive, submitArchive } from "../lib/archiveApi";
import type { ApplicationType } from "../lib/data";
import { normalizeHttpUrl } from "../lib/urls";
import { Button, cx, Field, IconButton, inputCls, Segmented, Surface, TextInput } from "./ui";

const nameKey = "is-archive-submitter";
function rememberedName() {
  try {
    return localStorage.getItem(nameKey) ?? "";
  } catch {
    return "";
  }
}

const fields = [
  ["title", "Position", 140],
  ["organization", "Company or organization", 120],
  ["location", "Location or remote", 140],
  ["url", "Public listing link", 2048],
  ["details", "Details", 2000],
] as const;

export default function ArchiveForm({
  editing,
  close,
  onSaved,
}: {
  editing?: ArchiveEntry;
  close: () => void;
  onSaved: () => void;
}) {
  const [type, setType] = useState<ApplicationType>(editing?.type ?? "internship");
  const typePicked = useRef(false);
  const form = useRef<HTMLFormElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const scanPicker = useRef<HTMLInputElement>(null);
  const [autofill, setAutofill] = useState(false);
  const task = useRef<AbortController | null>(null);
  const [images, setImages] = useState<string[]>([]);
  const [dropping, setDropping] = useState(false);
  const [scanDrop, setScanDrop] = useState(false);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [processing, setProcessing] = useState("");
  const [notice, setNotice] = useState("");
  const [scanError, setScanError] = useState("");
  const placeholders = {
    title: type === "internship" ? "e.g. UX/UI Design Intern" : "e.g. Junior Web Developer",
    organization: "e.g. Pixelcraft Studio",
    location: "e.g. Makati, Philippines or Remote",
    url: "https://example.com/careers/position",
    details:
      type === "internship"
        ? "Describe the work, required hours, allowance and application deadline."
        : "Describe the role, qualifications, work setup and how to apply.",
  };
  useEffect(() => {
    // A missed drop must not replace the draft with a browser file preview.
    const preventFileNavigation = (event: DragEvent) => {
      if (event.dataTransfer?.types?.includes("Files")) event.preventDefault();
    };
    window.addEventListener("dragover", preventFileNavigation, true);
    window.addEventListener("drop", preventFileNavigation, true);
    return () => {
      task.current?.abort();
      window.removeEventListener("dragover", preventFileNavigation, true);
      window.removeEventListener("drop", preventFileNavigation, true);
    };
  }, []);
  function cancelScan() {
    task.current?.abort();
    task.current = null;
    setProcessing("");
    setNotice("Scan canceled. Attached images and entered text are unchanged.");
  }
  async function attach(files: File[], mode: "attach" | "autofill" = "attach") {
    if (task.current || lock.current || !files.length) return;
    setAutofill(mode === "autofill");
    const { accepted, error } = selectScreenshots(files, images.length, limit);
    setScanError(error);
    setNotice("");
    if (!accepted.length) return;
    const controller = new AbortController();
    task.current = controller;
    const { signal } = controller;
    setProcessing("Preparing screenshots…");
    let timeout: number | undefined;
    try {
      const batch: string[] = [];
      const problems = error ? [error] : [];
      for (const file of accepted) {
        try {
          batch.push(await listingImage(file));
        } catch {
          problems.push("Couldn’t open " + file.name + ". Try a different screenshot.");
        }
        if (signal.aborted) return;
      }
      setScanError(problems.join(" "));
      if (!batch.length) return;
      setImages((current) => [...current, ...batch]);
      if (mode === "attach") return;
      const progress = (index: number) => {
        window.clearTimeout(timeout);
        setProcessing("Reading screenshot " + (index + 1) + " of " + batch.length + "…");
        timeout = window.setTimeout(() => {
          cancelScan();
          setNotice("Scan timed out. Your images are attached. Fill in any missing details.");
        }, 45000);
      };
      signal.addEventListener("abort", () => window.clearTimeout(timeout), { once: true });
      progress(0);
      const { readListingText } = await import("../lib/listingOcr");
      if (signal.aborted) return;
      const hints = listingHints(await readListingText(batch, signal, progress));
      if (signal.aborted) return;
      if (hints.type && !typePicked.current) setType(hints.type);
      let count = 0;
      for (const [key, , limit] of fields) {
        const field = form.current?.elements.namedItem(key);
        const hint = hints[key];
        if (!hint || (key === "url" && hint.length > limit)) continue;
        if (
          (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) &&
          !field.value.trim()
        ) {
          field.value = hint.slice(0, limit);
          count++;
        }
      }
      setNotice(
        count
          ? "Suggestions added. Check the details and link before submitting."
          : "No new fields detected. You can fill them in manually.",
      );
    } catch {
      if (!signal.aborted)
        setNotice("Couldn’t read the text. Fill in any missing details manually.");
    } finally {
      window.clearTimeout(timeout);
      if (!signal.aborted) {
        task.current = null;
        setProcessing("");
      }
    }
  }
  const [name, setName] = useState(rememberedName);
  const [remember, setRemember] = useState(true);
  const [publicCredit, setPublicCredit] = useState(false);
  const [storageWarning, setStorageWarning] = useState("");
  function forget() {
    try {
      localStorage.removeItem(nameKey);
      setStorageWarning("");
    } catch {
      setStorageWarning("Couldn’t clear the saved name. Clear this site’s data in your browser.");
    }
  }
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const lock = useRef(false);
  const dismiss = () => {
    if (!lock.current) close();
  };
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current || saved || processing) return;
    const data = new FormData(event.currentTarget);
    const value = (key: string) => String(data.get(key) ?? "").trim();
    const submitterName = name.trim();
    if (!editing && !submitterName) return setError("Enter your name or nickname.");
    if (fields.some(([name]) => !value(name))) return setError("Please fill in every field.");
    const url = normalizeHttpUrl(value("url"));
    if (
      !url ||
      url.length > 2048 ||
      !/^https?:\/\/[a-z0-9.-]+\.[a-z0-9-]+(:\d+)?([/?#]|$)/i.test(url)
    )
      return setError("Enter a public HTTP or HTTPS link to the listing.");
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const values = {
        type,
        title: value("title"),
        organization: value("organization"),
        location: value("location"),
        details: value("details"),
        url,
      };
      if (editing) {
        await editArchive(editing.id, editing.pending, values);
        onSaved();
        return;
      }
      await submitArchive({ ...values, publicCredit, images, submitterName });
      if (remember) {
        try {
          localStorage.setItem(nameKey, submitterName);
          setStorageWarning("");
        } catch {
          setStorageWarning("Your browser couldn’t remember your name for next time.");
        }
      }
      setSaved(true);
      onSaved();
    } catch (err) {
      setError(
        (err as { code?: string })?.code === "23505"
          ? "This link has already been submitted."
          : editing
            ? (err as { code?: string })?.code === "P0002"
              ? "This listing has changed or was removed. Close the editor and reopen the listing."
              : "Changes weren’t saved. Check the details and try again."
            : "Your listing couldn't be submitted. Check the details and try again.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const feedback = (processing || notice || scanError) && (
    <div className="text-sm text-muted">
      <p>{processing || notice}</p>
      {autofill && processing && (
        <Button type="button" variant="ghost" onClick={cancelScan}>
          Cancel scan
        </Button>
      )}
      {scanError && <p className="text-red-500">{scanError}</p>}
    </div>
  );
  return (
    <Surface
      open
      label={editing ? "Edit listing" : "Submit a listing"}
      width={540}
      onClose={dismiss}
    >
      <div className="overflow-y-auto px-5 pt-4 pb-7 md:p-7">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-2xl font-semibold">
            {editing ? "Edit listing" : saved ? "Submitted for review" : "Submit a listing"}
          </h2>
          <IconButton
            label={editing ? "Close editor" : "Close submission"}
            disabled={busy}
            onClick={dismiss}
          >
            <X className="size-5" />
          </IconButton>
        </div>
        {storageWarning && (
          <p role="alert" className="mb-3 text-sm text-muted">
            {storageWarning}
          </p>
        )}
        {saved ? (
          <>
            <p role="status">
              Thanks for sharing! Your {type} listing is in review. It will appear in the public
              archive once approved.
            </p>
            {remember && !storageWarning && (
              <Button
                variant="ghost"
                className="mt-2"
                onClick={() => {
                  forget();
                  setRemember(false);
                }}
              >
                Forget my name
              </Button>
            )}
            <Button className="mt-6 w-full" onClick={dismiss}>
              Done
            </Button>
          </>
        ) : (
          <form
            ref={form}
            onSubmit={submit}
            onPaste={(event) => {
              const files = Array.from(event.clipboardData.files);
              if (!editing && !busy && !processing && files.length) {
                event.preventDefault();
                void attach(files);
              }
            }}
          >
            <p className="mb-5 text-sm text-muted">
              {editing
                ? editing.pending
                  ? "Your changes will stay in review until you approve this listing."
                  : "Saved changes will appear in the public archive immediately."
                : "A reviewer will check your listing before it goes public. Only share public details and links."}
            </p>
            <fieldset disabled={busy} className="flex min-w-0 flex-col gap-4">
              {!editing && (
                <>
                  <input
                    ref={scanPicker}
                    type="file"
                    multiple
                    hidden
                    aria-label="Screenshots for AI autofill"
                    accept={SCREENSHOT_ACCEPT}
                    onChange={(event) => {
                      const files = Array.from(event.currentTarget.files ?? []);
                      event.currentTarget.value = "";
                      void attach(files, "autofill");
                    }}
                  />
                  <input
                    ref={picker}
                    type="file"
                    multiple
                    hidden
                    aria-label="Listing screenshot"
                    accept={SCREENSHOT_ACCEPT}
                    onChange={(event) => {
                      const files = Array.from(event.currentTarget.files ?? []);
                      event.currentTarget.value = "";
                      void attach(files);
                    }}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={!!processing || images.length >= limit}
                    className={cx(
                      "h-auto! min-h-12 whitespace-normal! py-3 text-center",
                      scanDrop && "border-accent! bg-accent-soft!",
                    )}
                    onClick={() => scanPicker.current?.click()}
                    onDragOver={(event) => {
                      event.preventDefault();
                      setScanDrop(true);
                    }}
                    onDragLeave={() => setScanDrop(false)}
                    onDrop={(event) => {
                      event.preventDefault();
                      setScanDrop(false);
                      void attach(Array.from(event.dataTransfer.files), "autofill");
                    }}
                  >
                    <ScanText className="pointer-events-none size-5 shrink-0" />
                    {scanDrop ? "Drop to autofill" : "Upload or drop screenshots for AI autofill"}
                  </Button>
                  <div role="status" className="empty:hidden">
                    {autofill && feedback}
                  </div>
                  <Field label="Your name or nickname" htmlFor="submission-name">
                    <TextInput
                      id="submission-name"
                      placeholder="e.g. Alex"
                      required
                      maxLength={80}
                      autoComplete="off"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      aria-describedby="submission-name-help"
                    />
                    <p id="submission-name-help" className="text-xs text-muted">
                      The reviewer sees your name. Public credit is optional.
                    </p>
                    <label className="flex min-h-11 items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="size-4 shrink-0 accent-accent"
                        checked={publicCredit}
                        onChange={(event) => setPublicCredit(event.target.checked)}
                      />
                      Show my name publicly on this listing after approval
                    </label>
                    <label className="flex min-h-11 items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="size-4 accent-accent"
                        checked={remember}
                        onChange={(event) => {
                          setRemember(event.target.checked);
                          if (!event.target.checked) forget();
                        }}
                      />
                      Remember my name in this browser
                    </label>
                  </Field>
                </>
              )}
              <Segmented<ApplicationType>
                label="Listing type"
                value={type}
                onChange={(value) => {
                  typePicked.current = true;
                  setType(value);
                }}
                options={[
                  { value: "internship", label: "Internship" },
                  { value: "job", label: "Job" },
                ]}
              />
              {fields.map(([name, label, maxLength]) => (
                <Field key={name} label={label} htmlFor={"submission-" + name}>
                  {name === "details" ? (
                    <textarea
                      required
                      defaultValue={editing?.details}
                      id="submission-details"
                      placeholder={placeholders.details}
                      name="details"
                      maxLength={maxLength}
                      className={inputCls() + " min-h-28 py-3"}
                    />
                  ) : (
                    <TextInput
                      required
                      defaultValue={editing?.[name]}
                      id={"submission-" + name}
                      placeholder={placeholders[name]}
                      name={name}
                      maxLength={maxLength}
                      inputMode={name === "url" ? "url" : "text"}
                    />
                  )}
                </Field>
              ))}
              {!editing && (
                <>
                  <Field label="Images" optional hint={SCREENSHOT_HINT}>
                    <AttachmentCount count={images.length} limit={limit} />
                    <button
                      type="button"
                      data-screenshot-upload
                      aria-disabled={!!processing || images.length >= limit}
                      onClick={() => {
                        if (!processing && images.length < limit) picker.current?.click();
                      }}
                      onDragOver={(event) => {
                        event.preventDefault();
                        setDropping(true);
                      }}
                      onDragLeave={() => setDropping(false)}
                      onDrop={(event) => {
                        event.preventDefault();
                        setDropping(false);
                        void attach(Array.from(event.dataTransfer.files));
                      }}
                      className={cx(
                        "press flex flex-col items-center justify-center gap-2 rounded-[18px] border-2 border-dashed px-6 py-7 text-center transition-colors",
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
                        {images.length >= limit
                          ? "Remove an image to add another"
                          : dropping
                            ? "Drop to add"
                            : "Drop screenshots, click to upload, or paste"}
                      </span>
                      <span className="text-xs text-muted">Job posts and internship listings</span>
                    </button>
                    {images.length > 0 && (
                      <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
                        {images.map((src, i) => (
                          <ScreenshotThumbnail
                            key={i}
                            src={src}
                            position={i + 1}
                            total={images.length}
                            context="this listing"
                            onOpen={() => setViewerIndex(i)}
                            onRemove={() => {
                              if (task.current) cancelScan();
                              setImages((current) => current.filter((_, index) => index !== i));
                              setNotice("");
                              setScanError("");
                            }}
                          />
                        ))}
                      </div>
                    )}
                    <Lightbox images={images} index={viewerIndex} onChange={setViewerIndex} />
                  </Field>
                  <p className="text-xs text-muted">
                    Attached images become public after approval. Remove private information before
                    submitting.
                  </p>
                  {!autofill && (
                    <div role="status" className="empty:hidden">
                      {feedback}
                    </div>
                  )}
                </>
              )}{" "}
              {error && (
                <p role="alert" className="text-sm text-red-500">
                  {error}
                </p>
              )}
              <Button disabled={!!processing} type="submit">
                {editing
                  ? busy
                    ? "Saving…"
                    : "Save changes"
                  : busy
                    ? "Submitting…"
                    : "Submit for review"}
              </Button>
            </fieldset>
          </form>
        )}
      </div>
    </Surface>
  );
}

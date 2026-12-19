import { AnimatePresence, motion, useAnimationControls } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  Building,
  Check,
  ImagePlus,
  Laptop,
  MapPin,
  Shuffle,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type DragEvent, type FormEvent, type ReactNode } from "react";
import {
  DEFAULT_PROGRESS,
  APPLICATION_TYPE_LABEL,
  applicationDateLabel,
  formatDate,
  PLATFORM_META,
  SETUP_META,
  STATUS_META,
  STAGES,
  todayIso,
  timelineForStatus,
  type Application,
  type Platform,
  type Setup,
} from "../lib/data";
import { normalizeHttpUrl } from "../lib/urls";
import { trimApplication } from "../lib/trimFields";
import useImagePreviews from "../lib/useImagePreviews";
import useSubmissionGuard from "../lib/useSubmissionGuard";
import {
  APPLICATION_ATTACHMENT_LIMIT,
  SCREENSHOT_ACCEPT,
  SCREENSHOT_HINT,
  selectScreenshots,
} from "../lib/screenshots";
import DatePicker from "./DatePicker";
import Lightbox from "./Lightbox";
import ScreenshotThumbnail from "./ScreenshotThumbnail";
import AttachmentCount from "./AttachmentCount";
import SaveError from "./SaveError";
import { useIsMobile, useStore } from "../lib/store";
import { LinkPreview } from "./NoteForm";
import {
  Button,
  CompanyLogo,
  ConfirmDialog,
  cx,
  Field,
  IconButton,
  inputCls,
  PlatformBadge,
  PlatformIcon,
  ProgressBar,
  Segmented,
  spring,
  StatusPill,
  Surface,
  TextInput,
} from "./ui";

type Draft = Omit<Application, "id">;
const blank = (): Draft => ({
  company: "",
  role: "",
  applicationType: "internship",
  setup: "remote",
  location: "",
  platform: "linkedin",
  contactEmail: "",
  link: "",
  dateApplied: todayIso(),
  status: "applied",
  progress: DEFAULT_PROGRESS.applied,
  rejectionReason: "",
  notes: "",
  images: [],
  followUp: "",
  timeline: {},
});

const STATUSES = STAGES;
const STEPS = [
  { label: "The role", question: "What are you applying for?" },
  { label: "How you applied", question: "Where did you apply?" },
  { label: "Progress", question: "Where are things at?" },
  { label: "Details", question: "Anything to remember?" },
  { label: "Review", question: "Check everything, then save." },
];
const PLATFORM_HINT: Record<Platform, string> = {
  jobstreet: "Job portal",
  linkedin: "Professional network",
  facebook: "Groups and pages",
  email: "Sent directly to HR",
  other: "Company site, referral",
};
const LAST = STEPS.length - 1;

function validateStep(step: number, x: Draft) {
  x = trimApplication(x);
  const e: Record<string, string> = {};
  if (step === 0) {
    if (!x.company.trim()) e.company = "Add the company name.";
    if (!x.role.trim()) e.role = "Add the position or internship type.";
  }
  if (step === 1) {
    if (!x.dateApplied)
      e.dateApplied =
        x.status === "saved"
          ? "Pick the date you saved this opportunity."
          : "Pick the date you applied.";
    if (x.platform === "email") {
      if (!x.contactEmail?.trim()) e.contactEmail = "Add the email you sent it to.";
      else if (!/^\S+@\S+\.\S+$/.test(x.contactEmail))
        e.contactEmail = "That email looks incomplete.";
    } else if (x.link?.trim() && !normalizeHttpUrl(x.link))
      e.link = "Enter a valid HTTP or HTTPS job link.";
  }
  return e;
}

export default function ApplicationForm() {
  const { form, closeForm, apps, addApp, updateApp, toast, saving } = useStore();
  const imagePreview = useImagePreviews(form.open);
  const submission = useSubmissionGuard(true);
  const busy = saving || submission.pending;
  const isMobile = useIsMobile();
  const editing = form.id ? apps.find((a) => a.id === form.id) : undefined;
  const [d, setD] = useState<Draft>(blank);
  const [step, setStep] = useState(0);
  const [maxStep, setMaxStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState<string[]>([]);
  const [imageError, setImageError] = useState("");
  const [dropping, setDropping] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const snapshot = useRef("");
  const fileRef = useRef<HTMLInputElement>(null);
  const imageList = useRef<string[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const shake = useAnimationControls();

  useEffect(() => {
    if (!form.open) return;
    const init = editing
      ? { ...blank(), ...editing, applicationType: editing.applicationType }
      : { ...blank(), ...form.prefill };
    setD(init);
    imageList.current = init.images;
    snapshot.current = JSON.stringify(editing ? init : blank());
    const start = editing ? LAST : form.noteId ? 1 : 0;
    setStep(start);
    setMaxStep(start);
    setDir(1);
    setErrors({});
    setSaved(false);
    setSaveFailed(false);
    setLightbox(null);
    setImageError("");
    submission.reset();
    setConfirmDiscard(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.open, form.id]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    if (k === "images") imageList.current = v as string[];
    setD((x) => ({ ...x, [k]: v }));
    if (errors[k as string]) setErrors(({ [k as string]: _, ...rest }) => rest);
  };

  const goTo = (to: number) => {
    if (to === step || to < 0 || to > LAST) return;
    setDir(to > step ? 1 : -1);
    setStep(to);
    setMaxStep((m) => Math.max(m, to));
    setErrors({});
    scrollRef.current?.scrollTo({ top: 0 });
  };

  const next = () => {
    const e = validateStep(step, d);
    if (Object.keys(e).length) {
      setErrors(e);
      shake.start({ x: [0, -8, 8, -5, 5, 0], transition: { duration: 0.36 } });
      document.getElementById(`f-${Object.keys(e)[0]}`)?.focus();
      return;
    }
    if (step < LAST) goTo(step + 1);
    else save();
  };

  const save = async () => {
    if (saving || submission.isLocked()) return;
    // Re-check required steps in case they were skipped via edit links.
    for (const s of [0, 1]) {
      const e = validateStep(s, d);
      if (Object.keys(e).length) {
        goTo(s);
        setTimeout(() => setErrors(e), 0);
        return;
      }
    }
    const clean = trimApplication({
      ...d,
      company: d.company.trim(),
      role: d.role.trim(),
      contactEmail: d.platform === "email" ? d.contactEmail : undefined,
      link:
        d.platform === "email" || !d.link?.trim()
          ? undefined
          : (normalizeHttpUrl(d.link) ?? undefined),
      rejectionReason: d.status === "rejected" ? d.rejectionReason : undefined,
      followUp: d.followUp || undefined,
      timeline: timelineForStatus(
        d.timeline,
        d.status,
        d.status === "applied" ? d.dateApplied.trim() : todayIso(),
      ),
    });
    await submission.run(async () => {
      try {
        if (editing) {
          if (!(await updateApp(editing.id, clean))) {
            setSaveFailed(true);
            return false;
          }
          toast("Changes saved");
        } else {
          if (!(await addApp(clean, form.noteId))) {
            setSaveFailed(true);
            return false;
          }
          if (form.noteId) {
            toast(`${clean.company} moved to Applications`);
          } else toast(`${clean.company} added`);
        }
        setSaveFailed(false);
        setSaved(true);
        setTimeout(closeForm, 950);
        return true;
      } catch {
        setSaveFailed(true);
        toast(
          "Your application changes were not saved. Your draft is still here—please try again.",
          "danger",
        );
        return false;
      }
    });
  };

  const requestClose = () => {
    if (saved || busy || submission.isLocked()) return;
    if (JSON.stringify(d) !== snapshot.current) setConfirmDiscard(true);
    else closeForm();
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!saved && !busy && !submission.isLocked()) next();
  };

  /* images */
  const addImages = (files: File[]) => {
    const { accepted, error } = selectScreenshots(
      files,
      imageList.current.length,
      APPLICATION_ATTACHMENT_LIMIT,
    );
    setImageError(error);
    const imgs = accepted.map(imagePreview);
    if (!imgs.length) return;
    const images = [...imageList.current, ...imgs];
    imageList.current = images;
    setD((x) => ({ ...x, images }));
    setLoading((l) => [...l, ...imgs]);
    imgs.forEach((src, i) =>
      setTimeout(() => setLoading((l) => l.filter((x) => x !== src)), 650 + i * 180),
    );
  };
  useEffect(() => {
    if (!form.open || step !== 3) return;
    const onPaste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])];
      if (files.length) {
        e.preventDefault();
        addImages(files);
      }
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [form.open, step]);
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDropping(false);
    addImages([...e.dataTransfer.files]);
  };

  const subtext =
    editing && step === LAST
      ? "Jump to any section to make changes."
      : form.noteId && step === 1 && !editing
        ? "Pre-filled from your note. " + STEPS[1].question
        : STEPS[step].question;

  return (
    <Surface
      open={form.open}
      onClose={requestClose}
      origin={form.origin}
      label={editing ? "Edit application" : "New application"}
      width={560}
      z={70}
      tall
    >
      <form
        onSubmit={onSubmit}
        onKeyDown={(event) => {
          if (
            event.key === "Enter" &&
            event.repeat &&
            !(event.target instanceof HTMLTextAreaElement)
          )
            event.preventDefault();
        }}
        autoComplete="off"
        noValidate
        className="flex min-h-0 flex-1 flex-col"
      >
        {/* Header */}
        <div className="shrink-0 px-5 pt-1 md:px-6 md:pt-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-xl font-semibold">
                {editing ? "Edit application" : "New application"}
              </h2>
              <AnimatePresence mode="wait" initial={false}>
                <motion.p
                  key={subtext}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="text-[13px] text-muted"
                >
                  {subtext}
                </motion.p>
              </AnimatePresence>
            </div>
            <IconButton
              type="button"
              label="Close"
              onClick={requestClose}
              className="-mt-1 -mr-1 bg-fg/5"
            >
              <X className="size-[18px]" />
            </IconButton>
          </div>
          <Stepper step={step} maxStep={maxStep} onJump={goTo} />
        </div>

        {/* Step content: the only scrolling region */}
        <div
          ref={scrollRef}
          className="relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain"
        >
          <AnimatePresence mode="popLayout" initial={false} custom={dir}>
            <motion.div
              key={step}
              custom={dir}
              variants={{
                enter: (d: number) => ({ x: d * 48, opacity: 0 }),
                center: { x: 0, opacity: 1 },
                exit: (d: number) => ({ x: d * -48, opacity: 0 }),
              }}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ type: "spring", bounce: 0, duration: 0.38 }}
              className="px-5 pt-5 pb-6 md:px-6"
            >
              {step === 0 && <StepRole d={d} set={set} errors={errors} />}
              {step === 1 && <StepPlatform d={d} set={set} errors={errors} />}
              {step === 2 && <StepProgress d={d} set={set} setD={setD} />}
              {step === 3 && (
                <StepDetails
                  d={d}
                  set={set}
                  loading={loading}
                  imageError={imageError}
                  dropping={dropping}
                  setDropping={setDropping}
                  onDrop={onDrop}
                  onPick={() => fileRef.current?.click()}
                  onOpen={setLightbox}
                />
              )}
              {step === 4 && <StepReview d={d} onEdit={goTo} onOpen={setLightbox} />}
            </motion.div>
          </AnimatePresence>
          <input
            ref={fileRef}
            type="file"
            accept={SCREENSHOT_ACCEPT}
            multiple
            hidden
            onChange={(e) => (addImages([...(e.target.files ?? [])]), (e.target.value = ""))}
          />

          <AnimatePresence>
            {saved && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-card"
              >
                <motion.svg
                  viewBox="0 0 52 52"
                  className="size-20"
                  initial={{ scale: 0.6 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", bounce: 0.3, duration: 0.5 }}
                >
                  <circle cx="26" cy="26" r="25" fill="#E8693F" />
                  <motion.path
                    d="M15 27l7 7 15-16"
                    fill="none"
                    stroke="#fff"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.4, delay: 0.2, ease: "easeOut" }}
                  />
                </motion.svg>
                <p className="mt-4 text-lg font-semibold">
                  {editing ? "Changes saved" : "Application saved"}
                </p>
                <p className="text-sm text-muted">{d.company}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Footer */}
        {saveFailed && (
          <div className="shrink-0 px-5 pb-3 md:px-6">
            <SaveError busy={busy} onRetry={save} />
          </div>
        )}
        <div className="flex shrink-0 items-center gap-2 border-t border-line px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)] md:px-6 md:pb-4">
          {step > 0 && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => goTo(step - 1)}
              disabled={saved || busy}
              className="px-3.5"
            >
              <ArrowLeft className="size-4" /> Back
            </Button>
          )}
          <motion.div animate={shake} className={cx("md:ml-auto", isMobile ? "flex-1" : "")}>
            <Button
              type="submit"
              disabled={saved || busy}
              className={cx("w-full md:min-w-[160px]")}
            >
              {step === LAST ? (
                <>
                  <Check className="size-4" strokeWidth={2.5} />{" "}
                  {editing ? "Save changes" : "Save application"}
                </>
              ) : (
                <>
                  Continue <ArrowRight className="size-4" />
                </>
              )}
            </Button>
          </motion.div>
        </div>
      </form>

      <ConfirmDialog
        open={confirmDiscard}
        title={editing ? "Discard your changes?" : "Discard this application?"}
        body="What you've entered so far won't be saved."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={() => {
          setConfirmDiscard(false);
          closeForm();
        }}
      />
      <Lightbox images={d.images} index={form.open ? lightbox : null} onChange={setLightbox} />
    </Surface>
  );
}

function Stepper({
  step,
  maxStep,
  onJump,
}: {
  step: number;
  maxStep: number;
  onJump: (i: number) => void;
}) {
  return (
    <div className="mt-4 pb-1">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-fg tabular-nums">
          Step {step + 1} of {STEPS.length}
        </span>
        <span className="text-muted">{STEPS[step].label}</span>
      </div>
      <div className="-mx-1 mt-1 flex">
        {STEPS.map((s, i) => {
          const reachable = i <= maxStep;
          const filled = i <= step;
          return (
            <button
              key={s.label}
              type="button"
              disabled={!reachable || i === step}
              onClick={() => onJump(i)}
              aria-label={
                reachable ? `Go to step ${i + 1}: ${s.label}` : `Step ${i + 1}: ${s.label} (locked)`
              }
              aria-current={i === step ? "step" : undefined}
              title={reachable ? s.label : `${s.label} (complete earlier steps first)`}
              className={cx(
                "group flex h-11 flex-1 items-center px-1",
                reachable && i !== step ? "cursor-pointer" : "disabled:cursor-default",
                !reachable && "disabled:cursor-not-allowed",
              )}
            >
              <span
                className={cx(
                  "relative h-1.5 w-full overflow-hidden rounded-full bg-track transition-transform",
                  reachable && i !== step && "group-hover:scale-y-150",
                )}
              >
                <motion.span
                  className="absolute inset-y-0 left-0 rounded-full bg-accent"
                  initial={false}
                  animate={{
                    width: filled ? "100%" : i <= maxStep ? "100%" : "0%",
                    opacity: filled ? 1 : i <= maxStep ? 0.35 : 1,
                  }}
                  transition={{ type: "spring", bounce: 0, duration: 0.5 }}
                />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

type SetFn = <K extends keyof Draft>(k: K, v: Draft[K]) => void;

function StepRole({ d, set, errors }: { d: Draft; set: SetFn; errors: Record<string, string> }) {
  return (
    <div className="flex flex-col gap-5">
      <Field label="Company name" htmlFor="f-company" error={errors.company}>
        <TextInput
          id="f-company"
          value={d.company}
          onChange={(e) => set("company", e.target.value)}
          error={errors.company}
          placeholder="e.g. Pixelcraft Studio"
          autoComplete="off"
          autoFocus={!d.company}
        />
      </Field>
      <Field label="Position / internship type" htmlFor="f-role" error={errors.role}>
        <TextInput
          id="f-role"
          value={d.role}
          onChange={(e) => set("role", e.target.value)}
          error={errors.role}
          placeholder="e.g. UX/UI Intern"
        />
      </Field>
      <Field label="Application type">
        <Segmented
          label="Application type"
          value={d.applicationType ?? "unset"}
          onChange={(value) => set("applicationType", value === "unset" ? undefined : value)}
          options={[
            { value: "internship", label: "Internship" },
            { value: "job", label: "Job" },
            { value: "unset", label: "Not set" },
          ]}
        />
      </Field>
      <Field label="Work setup">
        <Segmented<Setup>
          value={d.setup}
          onChange={(v) => set("setup", v)}
          options={[
            { value: "onsite", label: "On-site", icon: <Building className="size-4" /> },
            { value: "remote", label: "Remote", icon: <Laptop className="size-4" /> },
            { value: "hybrid", label: "Hybrid", icon: <Shuffle className="size-4" /> },
          ]}
        />
      </Field>
      <Field label="Location" htmlFor="f-location" optional>
        <div className="relative">
          <MapPin className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
          <TextInput
            id="f-location"
            value={d.location}
            onChange={(e) => set("location", e.target.value)}
            placeholder={d.setup === "remote" ? "Remote · PH" : "e.g. Makati City"}
            className="pl-10"
          />
        </div>
      </Field>
    </div>
  );
}

function StepPlatform({
  d,
  set,
  errors,
}: {
  d: Draft;
  set: SetFn;
  errors: Record<string, string>;
}) {
  return (
    <div className="flex flex-col gap-5">
      <div
        role="radiogroup"
        aria-label="Where you applied"
        className="grid grid-cols-2 gap-2 sm:grid-cols-3"
      >
        {(Object.keys(PLATFORM_META) as Platform[]).map((p) => {
          const active = d.platform === p;
          return (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => set("platform", p)}
              className={cx(
                "press relative flex min-h-[96px] flex-col items-start justify-between rounded-[18px] border p-3.5 text-left",
                active ? "border-accent" : "border-line hover:border-fg/20",
                p === "other" && "col-span-2 sm:col-span-1",
              )}
            >
              {active && (
                <motion.span
                  layoutId="app-platform"
                  transition={spring}
                  className="absolute inset-0 rounded-[17px] bg-accent-soft"
                />
              )}
              <span
                className={cx(
                  "relative flex size-9 items-center justify-center rounded-[11px]",
                  active ? "bg-accent text-white" : "bg-subtle text-fg",
                )}
              >
                <PlatformIcon platform={p} className="size-[18px]" />
              </span>
              <span className="relative mt-3">
                <span className="block text-[15px] font-semibold">{PLATFORM_META[p].label}</span>
                <span className="block text-xs text-muted">{PLATFORM_HINT[p]}</span>
              </span>
              <AnimatePresence>
                {active && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    exit={{ scale: 0 }}
                    transition={{ type: "spring", bounce: 0.3, duration: 0.35 }}
                    className="absolute top-3 right-3 flex size-5 items-center justify-center rounded-full bg-accent text-white"
                  >
                    <Check className="size-3" strokeWidth={3} />
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {d.platform === "email" ? (
          <motion.div
            key="email"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.18 }}
          >
            <Field label="Contact email" htmlFor="f-contactEmail" error={errors.contactEmail}>
              <TextInput
                id="f-contactEmail"
                type="email"
                inputMode="email"
                value={d.contactEmail}
                onChange={(e) => set("contactEmail", e.target.value)}
                error={errors.contactEmail}
                placeholder="careers@company.com"
              />
            </Field>
          </motion.div>
        ) : (
          <motion.div
            key="link"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.18 }}
            className="flex flex-col gap-2"
          >
            <Field label="Job post link" htmlFor="f-link" error={errors.link} optional>
              <TextInput
                id="f-link"
                type="url"
                inputMode="url"
                value={d.link}
                onChange={(e) => set("link", e.target.value)}
                error={errors.link}
                placeholder={`https://${d.platform === "other" ? "company.com/careers" : PLATFORM_META[d.platform].label.toLowerCase() + ".com/…"}`}
              />
            </Field>
            <AnimatePresence initial={false}>
              {d.link && normalizeHttpUrl(d.link) && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={spring}
                  className="overflow-hidden"
                >
                  <LinkPreview url={d.link} />
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>

      <Field
        label={`Date ${applicationDateLabel(d.status).toLowerCase()}`}
        htmlFor="f-dateApplied"
        error={errors.dateApplied}
      >
        <DatePicker
          id="f-dateApplied"
          value={d.dateApplied}
          max={todayIso()}
          allowClear={false}
          onChange={(value) => set("dateApplied", value)}
          error={errors.dateApplied}
        />
      </Field>
    </div>
  );
}

function StepProgress({
  d,
  set,
  setD,
}: {
  d: Draft;
  set: SetFn;
  setD: (fn: (x: Draft) => Draft) => void;
}) {
  const suggested = DEFAULT_PROGRESS[d.status];
  return (
    <div className="flex flex-col gap-6">
      <Field label="Status">
        <div className="flex flex-wrap gap-2">
          {STATUSES.map((s) => {
            const active = d.status === s;
            return (
              <button
                key={s}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  setD((x) => ({
                    ...x,
                    status: s,
                    progress: DEFAULT_PROGRESS[s],
                    timeline: timelineForStatus(x.timeline, s),
                  }))
                }
                className={cx(
                  "press flex h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium",
                  active
                    ? cx("border-transparent ring-1 ring-current/20", STATUS_META[s].pill)
                    : "border-line text-muted hover:text-fg",
                )}
              >
                <span className={cx("size-2 rounded-full", STATUS_META[s].dot)} />
                {STATUS_META[s].label}
              </button>
            );
          })}
        </div>
      </Field>

      <div className="rounded-[18px] border border-line p-4">
        <div className="flex items-center justify-between">
          <label htmlFor="f-progress" className="text-[13px] font-medium">
            Progress
          </label>
          <motion.span
            key={d.progress}
            initial={{ scale: 0.9 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", bounce: 0, duration: 0.25 }}
            className={cx(
              "rounded-full px-2.5 py-0.5 text-sm font-semibold tabular-nums",
              STATUS_META[d.status].pill,
            )}
          >
            {d.progress}%
          </motion.span>
        </div>
        <input
          id="f-progress"
          type="range"
          min={0}
          max={100}
          step={5}
          value={d.progress}
          onChange={(e) => set("progress", Number(e.target.value))}
          className="range mt-2"
          style={{ ["--v" as string]: `${d.progress}%` }}
        />
        <div className="-mt-1 flex items-center justify-between text-xs text-muted">
          <span>Just saved</span>
          {d.progress !== suggested ? (
            <button
              type="button"
              onClick={() => set("progress", suggested)}
              className="press -my-3 inline-flex h-11 items-center font-medium text-accent hover:text-accent-hover"
            >
              Reset to suggested {suggested}%
            </button>
          ) : (
            <span>Suggested for {STATUS_META[d.status].short}</span>
          )}
          <span>Decision</span>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {d.status === "rejected" && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ type: "spring", bounce: 0, duration: 0.4 }}
            className="-mt-2 overflow-hidden"
          >
            <div className="pt-2">
              <Field label="Reason / feedback" htmlFor="f-reason" optional>
                <textarea
                  id="f-reason"
                  rows={3}
                  value={d.rejectionReason}
                  onChange={(e) => set("rejectionReason", e.target.value)}
                  placeholder="What did they say? What would you do differently?"
                  className={cx(inputCls(), "h-auto py-2.5 leading-relaxed")}
                />
              </Field>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <Field
        label="Follow-up reminder"
        htmlFor="f-followUp"
        optional
        hint="We'll surface it on your dashboard."
      >
        <DatePicker
          id="f-followUp"
          value={d.followUp ?? ""}
          onChange={(value) => set("followUp", value)}
        />
      </Field>
    </div>
  );
}

function StepDetails({
  d,
  set,
  loading,
  imageError,
  dropping,
  setDropping,
  onDrop,
  onPick,
  onOpen,
}: {
  d: Draft;
  set: SetFn;
  loading: string[];
  imageError: string;
  dropping: boolean;
  setDropping: (v: boolean) => void;
  onDrop: (e: DragEvent) => void;
  onPick: () => void;
  onOpen: (index: number) => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      <Field label="Notes" htmlFor="f-notes" optional>
        <textarea
          id="f-notes"
          rows={5}
          value={d.notes}
          onChange={(e) => set("notes", e.target.value)}
          placeholder="Interview schedule, recruiter name, allowance, things to prepare…"
          className={cx(inputCls(), "h-auto py-2.5 leading-relaxed")}
        />
      </Field>
      <Field label="Images" optional hint={SCREENSHOT_HINT} error={imageError}>
        <AttachmentCount count={d.images.length} limit={APPLICATION_ATTACHMENT_LIMIT} />
        <button
          type="button"
          data-screenshot-upload
          onClick={onPick}
          onDragOver={(e) => (e.preventDefault(), setDropping(true))}
          onDragLeave={() => setDropping(false)}
          onDrop={onDrop}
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
            {dropping ? "Drop to add" : "Drop screenshots, click to upload, or paste"}
          </span>
          <span className="text-xs text-muted">Job posts, emails, offer letters</span>
        </button>
        {d.images.length > 0 && (
          <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
            <AnimatePresence initial={false}>
              {d.images.map((src, i) => (
                <ScreenshotThumbnail
                  key={src}
                  src={src}
                  position={i + 1}
                  total={d.images.length}
                  context={d.company || "this application"}
                  loading={loading.includes(src)}
                  onOpen={() => onOpen(i)}
                  onRemove={() =>
                    set(
                      "images",
                      d.images.filter((image) => image !== src),
                    )
                  }
                />
              ))}
            </AnimatePresence>
          </div>
        )}
      </Field>
    </div>
  );
}

function ReviewSection({
  title,
  step,
  onEdit,
  children,
}: {
  title: string;
  step: number;
  onEdit: (s: number) => void;
  children: ReactNode;
}) {
  return (
    <section className="border-b border-line px-4 py-3.5 last:border-b-0">
      <div className="-my-2 flex items-center justify-between">
        <h3 className="text-xs font-semibold tracking-[0.02em] text-muted uppercase">{title}</h3>
        <button
          type="button"
          onClick={() => onEdit(step)}
          className="press -mr-2 inline-flex h-11 items-center rounded-[10px] px-2 text-[13px] font-medium text-accent hover:text-accent-hover"
        >
          Edit
        </button>
      </div>
      <div className="mt-2">{children}</div>
    </section>
  );
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 py-1.5 text-sm sm:flex-row sm:items-baseline sm:justify-between sm:gap-4 sm:py-1">
      <span className="shrink-0 text-muted">{label}</span>
      <span className="min-w-0 max-w-full leading-relaxed font-medium whitespace-pre-wrap wrap-anywhere sm:flex-1 sm:text-right">
        {value}
      </span>
    </div>
  );
}

function StepReview({
  d,
  onEdit,
  onOpen,
}: {
  d: Draft;
  onEdit: (s: number) => void;
  onOpen: (index: number) => void;
}) {
  return (
    <div className="overflow-hidden rounded-[20px] border border-line">
      <ReviewSection title="The role" step={0} onEdit={onEdit}>
        <div className="flex min-w-0 items-start gap-3">
          <CompanyLogo name={d.company || "?"} size={44} />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] leading-snug font-semibold whitespace-pre-wrap wrap-anywhere">
              {d.company || <span className="text-red-600">Company missing</span>}
            </p>
            <p className="mt-1 text-[13px] leading-relaxed whitespace-pre-wrap text-muted wrap-anywhere">
              {d.role || "Position missing"}
            </p>
          </div>
        </div>
        <Row
          label="Application type"
          value={d.applicationType ? APPLICATION_TYPE_LABEL[d.applicationType] : "Not set"}
        />
        <Row
          label="Work setup"
          value={`${SETUP_META[d.setup]}${d.location ? ` · ${d.location}` : ""}`}
        />
      </ReviewSection>
      <ReviewSection title="How you applied" step={1} onEdit={onEdit}>
        <div className="mb-1">
          <PlatformBadge platform={d.platform} />
        </div>
        {d.platform === "email" ? (
          <Row label="Contact" value={d.contactEmail || "—"} />
        ) : (
          <Row label="Link" value={d.link ? d.link.replace(/^https?:\/\//, "") : "None"} />
        )}
        <Row
          label={`Date ${applicationDateLabel(d.status).toLowerCase()}`}
          value={formatDate(d.dateApplied, { month: "short", day: "numeric", year: "numeric" })}
        />
      </ReviewSection>
      <ReviewSection title="Progress" step={2} onEdit={onEdit}>
        <div className="flex items-center gap-3">
          <StatusPill status={d.status} />
          <ProgressBar value={d.progress} status={d.status} className="h-1.5 flex-1" />
          <span className="text-sm font-semibold tabular-nums">{d.progress}%</span>
        </div>
        <Row
          label="Follow-up"
          value={
            d.followUp
              ? formatDate(d.followUp, { weekday: "short", month: "short", day: "numeric" })
              : "Not set"
          }
        />
        {d.status === "rejected" && d.rejectionReason && (
          <p className="mt-1 rounded-[12px] bg-red-500/[0.07] px-3 py-2 text-[13px]">
            {d.rejectionReason}
          </p>
        )}
      </ReviewSection>
      <ReviewSection title="Details" step={3} onEdit={onEdit}>
        {d.notes ? (
          <p className="line-clamp-4 text-sm leading-relaxed whitespace-pre-line text-fg/85">
            {d.notes}
          </p>
        ) : (
          <p className="text-sm text-muted">No notes</p>
        )}
        {d.images.length > 0 && (
          <div className="mt-3 flex gap-1.5">
            {d.images.slice(0, 4).map((src, i) => (
              <ScreenshotThumbnail
                key={src + i}
                src={src}
                position={i + 1}
                total={d.images.length}
                context={d.company || "this application"}
                className="w-[72px] shrink-0"
                onOpen={() => onOpen(i)}
                badge={i === 3 && d.images.length > 4 ? `+${d.images.length - 4}` : undefined}
              />
            ))}
          </div>
        )}
      </ReviewSection>
    </div>
  );
}

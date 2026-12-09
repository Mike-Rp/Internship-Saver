import { AnimatePresence, motion } from "motion/react";
import {
  Ban,
  CalendarClock,
  Check,
  Copy,
  ExternalLink,
  MapPin,
  Pencil,
  Trash,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import Lightbox from "./Lightbox";
import { formatDate, SETUP_META, STATUS_META, type Application, type Status } from "../lib/data";
import { originFrom, useStore } from "../lib/store";
import {
  Button,
  CompanyLogo,
  ConfirmDialog,
  cx,
  IconButton,
  PlatformBadge,
  ProgressBar,
  spring,
  StatusPill,
  Surface,
} from "./ui";

const FLOW: Status[] = ["saved", "applied", "interview", "offer"];

export default function ApplicationDetail() {
  const { detail, closeDetail, apps } = useStore();
  const app = apps.find((a) => a.id === detail.id);
  // Keep the last app around so the exit animation has content after deletion.
  const [last, setLast] = useState<Application | undefined>(app);
  useEffect(() => {
    if (app) setLast(app);
  }, [app]);
  const shown = app ?? last;
  return (
    <Surface
      open={detail.open && !!app}
      onClose={closeDetail}
      origin={detail.origin}
      label="Application details"
      width={620}
      z={60}
    >
      {shown && <DetailBody app={shown} />}
    </Surface>
  );
}

function DetailBody({ app }: { app: Application }) {
  const { closeDetail, setStatus, deleteApp, toast, openForm, updateApp } = useStore();
  const [confirm, setConfirm] = useState(false);
  const [lightbox, setLightbox] = useState<number | null>(null);

  const flowIdx = FLOW.indexOf(app.status);
  const reached = (s: Status) => !!app.timeline[s] || (flowIdx >= 0 && FLOW.indexOf(s) <= flowIdx);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      toast("Could not copy the email. Please copy it manually.", "danger");
      return;
    }
    toast("Email copied");
  };

  return (
    <>
      <div className="flex shrink-0 items-start gap-3.5 px-5 pt-1 pb-4 md:px-6 md:pt-6">
        <CompanyLogo name={app.company} size={52} />
        <div className="min-w-0 flex-1">
          <h2 className="text-[22px] font-semibold [overflow-wrap:anywhere]">{app.company}</h2>
          <p className="mt-0.5 text-[15px] text-muted [overflow-wrap:anywhere]">{app.role}</p>
        </div>
        <IconButton label="Close" onClick={closeDetail} className="-mt-1 -mr-1 shrink-0 bg-fg/5">
          <X className="size-[18px]" />
        </IconButton>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6 md:px-6">
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusPill status={app.status} />
          <PlatformBadge platform={app.platform} />
          <span className="inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-full border border-line px-2.5 text-xs font-medium text-muted">
            {SETUP_META[app.setup]}
          </span>
          <span className="inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-full border border-line px-2.5 text-xs font-medium text-muted tabular-nums">
            Applied{" "}
            {formatDate(app.dateApplied, { month: "short", day: "numeric", year: "numeric" })}
          </span>
        </div>

        {app.location && (
          <div className="mt-3 flex min-w-0 items-start gap-2.5 rounded-[14px] border border-line bg-subtle/50 px-3.5 py-3">
            <MapPin aria-hidden className="mt-0.5 size-4 shrink-0 text-muted" strokeWidth={1.75} />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-medium text-muted">Location</p>
              <p className="mt-0.5 text-[13px] leading-relaxed [overflow-wrap:anywhere]">
                {app.location}
              </p>
            </div>
          </div>
        )}

        <div className="mt-5 flex items-center gap-3">
          <ProgressBar value={app.progress} status={app.status} className="h-1.5" />
          <span className="text-sm font-semibold tabular-nums">{app.progress}%</span>
        </div>

        {/* Actions */}
        <div className="mt-5 grid grid-cols-3 gap-2">
          <ActionBtn
            icon={<Pencil className="size-4" />}
            label="Edit"
            onClick={(el) => openForm(app.id, originFrom(el))}
          />
          <ActionBtn
            icon={<Ban className="size-4" />}
            label={app.status === "rejected" ? "Rejected" : "Mark rejected"}
            disabled={app.status === "rejected"}
            onClick={async () => {
              if (!(await setStatus(app.id, "rejected"))) return;
              toast(`Marked ${app.company} as rejected`, "neutral");
            }}
          />
          <ActionBtn
            icon={<Trash className="size-4" />}
            label="Delete"
            danger
            onClick={() => setConfirm(true)}
          />
        </div>

        {/* Timeline */}
        <section className="mt-7">
          <div className="flex items-baseline justify-between">
            <h3 className="text-[15px] font-semibold tracking-[-0.01em]">Progress timeline</h3>
            <span className="text-xs text-muted">Tap a stage to update</span>
          </div>
          <ol className="relative mt-3">
            {[...FLOW, "rejected" as Status].map((s, i, arr) => {
              const isRej = s === "rejected";
              const done = isRej ? app.status === "rejected" : reached(s);
              const current = app.status === s || (s === "applied" && app.status === "noreply");
              const last = i === arr.length - 1;
              return (
                <li key={s} className="relative">
                  {!last && (
                    <span
                      className={cx(
                        "absolute top-[38px] bottom-[-6px] left-[21px] w-0.5 rounded-full",
                        done && reached(arr[i + 1]) && !isRej ? STATUS_META[s].bar : "bg-track",
                      )}
                    />
                  )}
                  <button
                    onClick={async () => {
                      if (app.status === s) return;
                      if (!(await setStatus(app.id, s))) return;
                      toast(`Moved to ${STATUS_META[s].label}`);
                    }}
                    className={cx(
                      "press flex min-h-[52px] w-full items-center gap-3 rounded-[14px] px-2.5 py-2 text-left hover:bg-fg/[0.04]",
                      current && "bg-fg/[0.04]",
                    )}
                  >
                    <motion.span
                      layout
                      transition={spring}
                      className={cx(
                        "relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full border-2",
                        done
                          ? cx("border-transparent text-white", STATUS_META[s].dot)
                          : "border-line bg-card",
                      )}
                    >
                      <AnimatePresence>
                        {done && (
                          <motion.span
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            exit={{ scale: 0 }}
                            transition={{ type: "spring", bounce: 0.4, duration: 0.4 }}
                          >
                            {isRej ? (
                              <X className="size-3" strokeWidth={3} />
                            ) : (
                              <Check className="size-3" strokeWidth={3} />
                            )}
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </motion.span>
                    <div className="flex-1">
                      <p className={cx("text-[15px] font-medium", !done && "text-muted")}>
                        {STATUS_META[s].label}
                      </p>
                      {s === "applied" && app.status === "noreply" && (
                        <p className="text-xs text-muted">No reply yet</p>
                      )}
                    </div>
                    <span className="text-xs text-muted tabular-nums">
                      {app.timeline[s] ? formatDate(app.timeline[s]) : done ? "—" : ""}
                    </span>
                    {current && (
                      <span className="rounded-full bg-fg px-2 py-0.5 text-[10px] font-semibold text-bg">
                        Now
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ol>
        </section>

        {app.status === "rejected" && app.rejectionReason && (
          <section className="mt-6 rounded-[18px] bg-red-500/[0.07] p-4">
            <h3 className="text-[13px] font-semibold text-red-700 dark:text-red-300">
              Reason / feedback
            </h3>
            <p className="mt-1 text-[15px] leading-relaxed">{app.rejectionReason}</p>
          </section>
        )}

        <section className="mt-6">
          <h3 className="text-[15px] font-semibold tracking-[-0.01em]">Notes</h3>
          {app.notes ? (
            <p className="mt-2 text-[15px] leading-relaxed whitespace-pre-line text-fg/85">
              {app.notes}
            </p>
          ) : (
            <p className="mt-2 text-[15px] text-muted">No notes yet.</p>
          )}
        </section>

        {app.images.length > 0 && (
          <section className="mt-6">
            <h3 className="text-[15px] font-semibold tracking-[-0.01em]">
              Images <span className="font-normal text-muted">{app.images.length}</span>
            </h3>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {app.images.map((src, i) => (
                <button
                  key={src}
                  onClick={() => setLightbox(i)}
                  className="press aspect-[4/3] overflow-hidden rounded-[14px] border border-line bg-subtle hover:opacity-90"
                >
                  <img
                    src={src}
                    alt={`${app.company} attachment ${i + 1}`}
                    className="size-full object-cover"
                  />
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="mt-6 flex flex-col gap-2">
          {app.contactEmail && (
            <div className="flex items-center gap-3 rounded-[16px] border border-line p-1.5 pl-4">
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted">Contact email</p>
                <p className="truncate text-[15px] font-medium">{app.contactEmail}</p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => copy(app.contactEmail!)}>
                <Copy className="size-4" /> Copy
              </Button>
            </div>
          )}
          {app.link && (
            <a
              href={app.link.startsWith("http") ? app.link : `https://${app.link}`}
              target="_blank"
              rel="noreferrer"
              className="press flex min-h-[56px] items-center gap-3 rounded-[16px] border border-line px-4 hover:bg-fg/[0.03]"
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted">Job post</p>
                <p className="truncate text-[15px] font-medium">
                  {app.link.replace(/^https?:\/\//, "")}
                </p>
              </div>
              <ExternalLink className="size-4 shrink-0 text-muted" />
            </a>
          )}
          <div className="flex items-center gap-3 rounded-[16px] border border-line p-1.5 pl-4">
            <CalendarClock className="size-4 text-muted" />
            <div className="flex-1">
              <p className="text-xs text-muted">Follow-up reminder</p>
              <p className="text-[15px] font-medium">
                {app.followUp
                  ? formatDate(app.followUp, { weekday: "short", month: "short", day: "numeric" })
                  : "Not set"}
              </p>
            </div>
            {app.followUp && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => updateApp(app.id, { followUp: undefined })}
                className="text-muted"
              >
                Clear
              </Button>
            )}
          </div>
        </section>
        <div className="pb-safe" />
      </div>

      <ConfirmDialog
        open={confirm}
        title={`Delete ${app.company}?`}
        body="This removes the application, its notes, and images. This can't be undone."
        confirmLabel="Delete"
        onCancel={() => setConfirm(false)}
        onConfirm={async () => {
          if (!(await deleteApp(app.id))) return;
          setConfirm(false);
          closeDetail();
          toast(`${app.company} deleted`, "danger");
        }}
      />
      <Lightbox images={app.images} index={lightbox} onChange={setLightbox} />
    </>
  );
}

function ActionBtn({
  icon,
  label,
  onClick,
  danger,
  disabled,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: (el: HTMLElement) => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      disabled={disabled}
      onClick={(e) => onClick(e.currentTarget)}
      className={cx(
        "press flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-[16px] bg-subtle text-[13px] font-medium disabled:opacity-45",
        danger ? "text-red-600 hover:bg-red-500/10 dark:text-red-400" : "hover:bg-fg/[0.07]",
      )}
    >
      {icon}
      {label}
    </button>
  );
}

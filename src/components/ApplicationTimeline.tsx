import { Check, Code2, MailCheck, X } from "lucide-react";
import {
  formatDate,
  OPTIONAL_MILESTONES,
  STATUS_META,
  todayIso,
  timelineForStatus,
  type Application,
  type OptionalMilestone,
  type Status,
  type TimelineEvent,
} from "../lib/data";
import DatePicker from "./DatePicker";
import { cx } from "./ui";

const STATUS_FLOW: Status[] = ["saved", "applied", "interview", "offer"];
const EVENTS: TimelineEvent[] = [
  "saved",
  "applied",
  "emailConfirmation",
  "codeAssessment",
  "interview",
  "offer",
  "rejected",
];

interface Props {
  app: Application;
  saving: boolean;
  onStatusChange: (status: Status) => void;
  onMilestoneChange: (milestone: OptionalMilestone, date: string) => void;
}

export default function ApplicationTimeline({
  app,
  saving,
  onStatusChange,
  onMilestoneChange,
}: Props) {
  const timeline = timelineForStatus(app.timeline, app.status);
  const reached = (event: TimelineEvent) => {
    if (event === "emailConfirmation" || event === "codeAssessment") return !!timeline[event];
    if (event === "rejected") return app.status === "rejected";
    const index = STATUS_FLOW.indexOf(event);
    return (
      !!timeline[event] ||
      (index >= 0 &&
        STATUS_FLOW.indexOf(app.status === "noreply" ? "applied" : app.status) >= index)
    );
  };

  return (
    <section className="mt-7">
      <h3 className="text-[15px] font-semibold tracking-[-0.01em]">Progress timeline</h3>
      <p className="mt-1 text-xs leading-relaxed text-muted">
        Tap a stage to update your status. Add dates for optional milestones when they happen.
      </p>
      <ol className="relative mt-3">
        {EVENTS.map((event, index) => {
          const optional = OPTIONAL_MILESTONES.find((milestone) => milestone.id === event);
          const done = reached(event);
          const isCurrent =
            app.status === event || (event === "applied" && app.status === "noreply");
          const line = index < EVENTS.length - 1 && (
            <span
              aria-hidden
              className={cx(
                "absolute top-10 bottom-0 left-[21px] w-0.5 rounded-full",
                done && reached(EVENTS[index + 1]) ? "bg-accent/35" : "bg-track",
              )}
            />
          );
          if (optional) {
            const Icon = optional.id === "codeAssessment" ? Code2 : MailCheck;
            const fieldId = `milestone-${app.id}-${optional.id}`;
            return (
              <li key={event} className="relative">
                {line}
                <div className="flex items-start gap-3 px-2.5 py-3">
                  <span
                    className={cx(
                      "relative z-10 mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border-2",
                      done
                        ? "border-accent/20 bg-accent-soft text-accent"
                        : "border-dashed border-line bg-card text-muted",
                    )}
                  >
                    <Icon aria-hidden className="size-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <label
                        htmlFor={fieldId}
                        className={cx("text-sm font-medium", !done && "text-muted")}
                      >
                        {optional.label}
                      </label>
                      <span className="rounded-full border border-line px-2 py-0.5 text-[10px] font-medium text-muted">
                        Optional
                      </span>
                    </div>
                    <div className="mt-2 max-w-[230px]">
                      <DatePicker
                        id={fieldId}
                        value={timeline[optional.id] ?? ""}
                        max={todayIso()}
                        disabled={saving}
                        onChange={(date) => onMilestoneChange(optional.id, date)}
                      />
                    </div>
                  </div>
                </div>
              </li>
            );
          }
          const status = event as Status;
          return (
            <li key={event} className="relative">
              {line}
              <button
                type="button"
                aria-current={isCurrent ? "step" : undefined}
                disabled={saving}
                onClick={() => {
                  if (app.status !== status) onStatusChange(status);
                }}
                className={cx(
                  "press flex min-h-[52px] w-full items-center gap-3 rounded-[14px] px-2.5 py-2 text-left hover:bg-fg/[0.04] disabled:opacity-60",
                  isCurrent && "bg-fg/[0.04]",
                )}
              >
                <span
                  className={cx(
                    "relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full border-2",
                    done
                      ? cx("border-transparent text-white", STATUS_META[status].dot)
                      : "border-line bg-card",
                  )}
                >
                  {done &&
                    (status === "rejected" ? (
                      <X className="size-3" strokeWidth={3} />
                    ) : (
                      <Check className="size-3" strokeWidth={3} />
                    ))}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cx("block text-[15px] font-medium", !done && "text-muted")}>
                    {STATUS_META[status].label}
                  </span>
                  {status === "applied" && app.status === "noreply" && (
                    <span className="block text-xs text-muted">No reply yet</span>
                  )}
                </span>
                <span className="shrink-0 text-xs text-muted tabular-nums">
                  {timeline[status] ? formatDate(timeline[status]) : done ? "—" : ""}
                </span>
                {isCurrent && (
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
  );
}

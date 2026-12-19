import { motion } from "motion/react";
import { ChevronRight } from "lucide-react";
import ApplicationTypeBadge from "./ApplicationTypeBadge";
import { applicationDateLabel, formatDate, type Application } from "../lib/data";
import { originFrom, useStore } from "../lib/store";
import { CompanyLogo, cx, PlatformBadge, ProgressBar, StatusPill } from "./ui";

/** Responsive application row: stacked card on mobile, table-like row from md. */
export default function AppRow({
  app,
  index = 0,
  compact = false,
}: {
  app: Application;
  index?: number;
  compact?: boolean;
}) {
  const { openDetail } = useStore();
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ type: "spring", bounce: 0, duration: 0.5, delay: Math.min(index, 10) * 0.035 }}
    >
      <button
        onClick={(e) => openDetail(app.id, originFrom(e.currentTarget))}
        className={cx(
          "press group grid w-full items-center gap-x-4 gap-y-3 rounded-[18px] p-3 text-left hover:bg-fg/[0.035] active:bg-fg/5",
          compact
            ? "grid-cols-[auto_1fr_auto]"
            : "grid-cols-[auto_1fr_auto] md:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)_minmax(0,0.9fr)_minmax(124px,1fr)_auto]",
        )}
      >
        <div
          className={cx(
            "flex min-w-0 items-center gap-3",
            compact ? "col-span-2" : "col-span-2 md:col-span-1",
          )}
        >
          <CompanyLogo name={app.company} />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold tracking-[-0.01em]">{app.company}</p>
            <p className="truncate text-[13px] text-muted">{app.role}</p>
            {app.applicationType && (
              <div className="mt-1.5">
                <ApplicationTypeBadge type={app.applicationType} />
              </div>
            )}
          </div>
        </div>
        {!compact && (
          <div className="hidden md:block">
            <PlatformBadge platform={app.platform} />
          </div>
        )}
        {!compact && (
          <p className="hidden text-[13px] text-muted tabular-nums md:block">
            <span className="block text-[11px]">{applicationDateLabel(app.status)}</span>{" "}
            {formatDate(app.dateApplied, { month: "short", day: "numeric", year: "numeric" })}
          </p>
        )}
        <div className={cx("flex items-center justify-end gap-2", !compact && "md:justify-start")}>
          <StatusPill status={app.status} />
        </div>
        {!compact && (
          <div className="col-span-3 flex items-center gap-3 md:col-span-1">
            <div className="flex items-center gap-2 md:hidden">
              <PlatformBadge platform={app.platform} />
              <span className="text-xs text-muted tabular-nums">
                {applicationDateLabel(app.status)} {formatDate(app.dateApplied)}
              </span>
            </div>
            <div className="flex flex-1 items-center gap-2 md:w-24 md:flex-none">
              <ProgressBar value={app.progress} status={app.status} />
              <span className="w-8 text-right text-xs text-muted tabular-nums">
                {app.progress}%
              </span>
            </div>
            <ChevronRight className="hidden size-4 text-muted opacity-0 transition-opacity group-hover:opacity-100 md:block" />
          </div>
        )}
        {compact && <span className="hidden" />}
      </button>
    </motion.li>
  );
}

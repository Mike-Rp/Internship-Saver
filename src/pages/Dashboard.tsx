import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  Ellipsis,
  Eye,
  Plus,
  StickyNote,
  X,
  Zap,
  PartyPopper,
  Bookmark,
} from "lucide-react";
import { deadlineInfo } from "../lib/notes";
import { useMemo, type ReactNode } from "react";
import { daysSince, formatDate, monthlyApplicationCount } from "../lib/data";
import { dueFollowUps, followUpDueDate } from "../lib/followUps";
import { originFrom, useStore } from "../lib/store";
import { CountUp, Heatmap, PlatformBars, RingGauge, SemiGauge } from "../components/charts";
import AppRow from "../components/AppRow";
import { Button, cx, IconButton, spring } from "../components/ui";

function Widget({
  children,
  className,
  i = 0,
}: {
  children: ReactNode;
  className?: string;
  i?: number;
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", bounce: 0, duration: 0.6, delay: 0.05 + i * 0.06 }}
      className={className}
    >
      {children}
    </motion.section>
  );
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default function Dashboard() {
  const {
    apps,
    user,
    goal,
    openForm,
    openDetail,
    navigate,
    dismissed,
    dismissFollowUp,
    toast,
    notes,
    openNoteDetail,
    openNoteForm,
  } = useStore();
  const firstName = user?.name.split(" ")[0] ?? "Mikha";

  const stats = useMemo(() => {
    const applied = apps.filter((a) => a.status !== "saved");
    const interviews = apps.filter(
      (a) => a.status === "interview" || a.status === "offer" || a.timeline.interview,
    ).length;
    const offers = apps.filter((a) => a.status === "offer").length;
    const responded = applied.filter((a) =>
      ["emailConfirmation", "codeAssessment", "interview", "offer", "rejected"].includes(a.status),
    ).length;
    return {
      total: apps.length,
      applied: applied.length,
      interviews,
      offers,
      interviewRate: applied.length ? Math.round((interviews / applied.length) * 100) : 0,
      responseRate: applied.length ? Math.round((responded / applied.length) * 100) : 0,
    };
  }, [apps]);

  const followUps = dueFollowUps(apps, dismissed);
  const fu = followUps[0];
  const recent = [...apps].sort((a, b) => b.dateApplied.localeCompare(a.dateApplied)).slice(0, 5);
  const toApply = notes.filter((n) => n.status === "toapply");
  const upcoming = toApply
    .filter((n) => {
      const info = deadlineInfo(n.deadline);
      return info && !info.past;
    })
    .sort((a, b) => a.deadline!.localeCompare(b.deadline!))
    .slice(0, 3);
  const monthlyApplied = monthlyApplicationCount(apps);
  const goalPct = Math.round((Math.min(monthlyApplied, goal) / goal) * 100);

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-muted">
            {new Date().toLocaleDateString("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </p>
          <h1 className="mt-1 text-[32px] font-semibold md:text-[40px]">
            {greeting()}, {firstName}
          </h1>
        </div>
        {apps.length > 0 && (
          <Button
            onClick={(e) => openForm(null, originFrom(e.currentTarget))}
            className="hidden sm:inline-flex"
          >
            <Plus className="size-4" strokeWidth={2.25} /> Add application
          </Button>
        )}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 md:mt-8 md:grid-cols-6 lg:grid-cols-12">
        {apps.length === 0 ? (
          <section
            aria-labelledby="dashboard-start-title"
            className={cx(
              "card p-6 md:col-span-6 md:p-10",
              notes.length ? "lg:col-span-8" : "lg:col-span-12",
            )}
          >
            <div
              aria-hidden="true"
              className="flex size-14 items-center justify-center rounded-[18px] bg-accent-soft text-accent"
            >
              <Bookmark className="size-7" strokeWidth={1.5} />
            </div>
            <p className="mt-6 text-xs font-semibold uppercase tracking-[0.12em] text-muted">
              One opportunity at a time
            </p>
            <h2
              id="dashboard-start-title"
              className="mt-2 max-w-lg text-[28px] leading-tight font-semibold md:text-[36px]"
            >
              Your next chapter starts here.
            </h2>
            <p className="mt-3 max-w-lg text-sm text-muted md:text-base">
              No applications yet. Add a role you're pursuing, or save an opportunity as a note
              while you decide. Your progress will appear here as you go.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Button onClick={(e) => openForm(null, originFrom(e.currentTarget))}>
                <Plus aria-hidden="true" className="size-4" /> Add application
              </Button>
              <Button
                variant="secondary"
                onClick={(e) => openNoteForm(null, originFrom(e.currentTarget))}
              >
                <StickyNote aria-hidden="true" className="size-4" /> Save a note
              </Button>
            </div>
            <div className="mt-8 grid gap-5 border-t border-line pt-6 sm:grid-cols-2">
              <div>
                <h3 className="text-sm font-semibold">Already applied?</h3>
                <p className="mt-1 text-sm text-muted">
                  Keep the role, application date and next steps together.
                </p>
              </div>
              <div>
                <h3 className="text-sm font-semibold">Still exploring?</h3>
                <p className="mt-1 text-sm text-muted">
                  Save a link, a deadline or a quick thought. Move it to applications when you're
                  ready.
                </p>
              </div>
            </div>
          </section>
        ) : (
          <>
            {/* Overview */}
            <Widget
              i={0}
              className="card flex flex-col p-5 md:col-span-6 md:p-6 lg:col-span-5 lg:row-span-2"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-[22px] font-semibold md:text-2xl">Applications Overview</h2>
                <IconButton
                  label="More options"
                  onClick={() => navigate("applications")}
                  className="border border-line"
                >
                  <Ellipsis className="size-[18px]" />
                </IconButton>
              </div>
              <div className="mt-4 flex items-center gap-3 rounded-[16px] bg-subtle px-4 py-3 text-sm">
                <Zap className="size-4 shrink-0 text-accent" strokeWidth={1.75} />
                <span>
                  You're <span className="font-semibold text-accent">{goalPct}%</span> of the way to
                  this month's goal.
                </span>
              </div>
              <div className="relative mx-auto mt-6 w-full max-w-[360px]">
                <SemiGauge value={monthlyApplied} max={goal} />
                <div className="absolute inset-x-0 bottom-0 flex flex-col items-center">
                  <p className="text-[56px] leading-none font-semibold tracking-[-0.04em]">
                    <CountUp value={monthlyApplied} delay={0.2} />
                  </p>
                  <p className="mt-1.5 text-sm text-muted">of {goal} submitted this month</p>
                </div>
              </div>
              <div className="mt-2 flex items-center justify-between px-1 text-xs text-muted tabular-nums">
                <span>0</span>
                <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-accent-soft px-2.5 font-medium text-[#B94A22] dark:text-[#F4936F]">
                  <span className="size-1.5 rounded-full bg-accent" />{" "}
                  {goal - Math.min(goal, monthlyApplied)} to go
                </span>
                <span>{goal}</span>
              </div>
              <div className="mt-6 grid grid-cols-3 gap-2.5 lg:mt-auto lg:pt-6">
                {[
                  {
                    label: "Total applied",
                    value: stats.applied,
                    pill: `${stats.total - stats.applied} saved`,
                    tone: "bg-fg text-bg",
                  },
                  {
                    label: "Interviews",
                    value: stats.interviews,
                    pill: stats.applied ? `${stats.interviewRate}%` : "Not yet",
                    tone: "bg-accent text-white",
                  },
                  {
                    label: "Offers",
                    value: stats.offers,
                    pill: `${stats.offers} received`,
                    tone: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
                  },
                ].map((s) => (
                  <div key={s.label} className="flex flex-col rounded-[18px] bg-subtle p-3.5">
                    <span
                      className={cx(
                        "self-start rounded-full px-2 py-0.5 text-[11px] font-semibold",
                        s.tone,
                      )}
                    >
                      {s.pill}
                    </span>
                    <p className="mt-3 text-[13px] leading-tight text-muted">{s.label}</p>
                    <p className="mt-1 text-[28px] leading-none font-semibold tracking-[-0.03em] tabular-nums">
                      {s.value}
                    </p>
                  </div>
                ))}
              </div>
            </Widget>

            {/* Response rate */}
            <Widget i={1} className="card p-5 md:col-span-6 md:p-6 lg:col-span-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Response rate</h2>
                  </div>
                  <p className="mt-0.5 text-xs text-muted">Activity, last 14 weeks</p>
                </div>
                <p className="text-[34px] leading-none font-semibold tracking-[-0.03em]">
                  {stats.applied ? (
                    <CountUp value={stats.responseRate} suffix="%" delay={0.3} />
                  ) : (
                    <span aria-label="No response rate yet">—</span>
                  )}
                </p>
              </div>
              {!stats.applied && (
                <p className="mt-3 text-xs text-muted">Response rate appears once you apply.</p>
              )}
              <div className="mt-5">
                <Heatmap apps={apps} />
              </div>
            </Widget>

            {/* Interview rate dark gauge */}
            <Widget
              i={2}
              className="relative flex flex-col items-center justify-center overflow-hidden rounded-[24px] bg-[#141414] p-5 text-white shadow-card md:col-span-3 lg:col-span-3 dark:border dark:border-line dark:bg-[#050505]"
            >
              <div
                aria-hidden
                className="absolute -top-16 -right-16 size-40 rounded-full bg-accent/20 blur-3xl"
              />
              <div className="relative">
                {stats.applied ? (
                  <RingGauge value={stats.interviewRate} size={176} />
                ) : (
                  <div aria-hidden="true" className="size-44" />
                )}
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <p className="text-[32px] leading-none font-semibold tracking-[-0.03em]">
                    {stats.applied ? (
                      <CountUp value={stats.interviewRate} suffix="%" delay={0.3} />
                    ) : (
                      <span aria-label="No interview rate yet">—</span>
                    )}
                  </p>
                  <p className="mt-1.5 text-xs text-white/65">Interview rate</p>
                </div>
              </div>
              <p className="relative mt-2 text-center text-xs text-white/55">
                {stats.applied
                  ? `${stats.interviews} of ${stats.applied} applications`
                  : "Interview rate appears once you apply."}
              </p>
            </Widget>

            {/* Follow up — orange highlight */}
            <Widget
              i={3}
              className="relative flex min-h-[260px] flex-col overflow-hidden rounded-[24px] bg-accent p-5 text-white shadow-[0_20px_40px_-20px_rgb(232_105_63/0.8)] md:col-span-3 md:p-6 lg:col-span-3"
            >
              <svg
                aria-hidden
                viewBox="0 0 100 100"
                className="absolute -right-6 -bottom-4 size-44 text-white/10"
              >
                <path
                  d="M28 12h44a6 6 0 0 1 6 6v72L50 72 22 90V18a6 6 0 0 1 6-6z"
                  fill="currentColor"
                />
              </svg>
              <AnimatePresence mode="wait" initial={false}>
                {fu ? (
                  <motion.div
                    key={fu.id}
                    initial={{ opacity: 0, x: 24 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -24 }}
                    transition={spring}
                    className="relative flex flex-1 flex-col"
                  >
                    <div className="flex items-center justify-between">
                      <h2 className="text-lg font-semibold">Follow up needed</h2>
                      {followUps.length > 1 && (
                        <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-semibold">
                          1 of {followUps.length}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 font-mono text-[12px] text-white/80">Follow-up reminder</p>
                    <ul className="mt-4 flex flex-col gap-2 text-[13px] text-white/90">
                      <li className="flex items-center gap-2">
                        <span className="w-3 text-center opacity-70">+</span> {fu.role}
                      </li>
                      <li className="flex items-center gap-2">
                        <span className="w-3 text-center opacity-70">−</span>
                        {fu.followUp
                          ? `Follow-up scheduled for ${formatDate(fu.followUp)}`
                          : "No reply after seven days"}
                      </li>
                    </ul>
                    <div className="mt-auto rounded-[18px] bg-white p-2 pt-2 text-[#141414]">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={(e) => openDetail(fu.id, originFrom(e.currentTarget))}
                          className="press flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-accent text-sm font-semibold text-white hover:bg-accent-hover"
                        >
                          <Eye className="size-4" /> View
                        </button>
                        <button
                          onClick={async () => {
                            if (!(await dismissFollowUp(fu.id))) return;
                            toast(`Dismissed ${fu.company}`, "neutral");
                          }}
                          aria-label={`Dismiss follow-up for ${fu.company}`}
                          className="press flex size-11 items-center justify-center rounded-full border border-accent/40 text-accent hover:bg-accent-soft"
                        >
                          <X className="size-4" />
                        </button>
                      </div>
                      <div className="mt-2 rounded-[12px] bg-[#F4F2EE] px-3 py-2">
                        <p className="text-sm font-semibold">{fu.company}</p>
                        <p className="text-xs text-[#6B6B6B]">
                          Applied {daysSince(fu.dateApplied)} days ago
                        </p>
                        <p className="mt-1 text-xs text-[#6B6B6B]">
                          Follow-up due {formatDate(followUpDueDate(fu)!)}
                        </p>
                      </div>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="done"
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={spring}
                    className="relative flex flex-1 flex-col items-start justify-center"
                  >
                    <PartyPopper className="size-7" strokeWidth={1.75} />
                    <h2 className="mt-3 text-lg font-semibold">All caught up</h2>
                    <p className="mt-1 text-sm text-white/80">No follow-up reminders right now.</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </Widget>

            {/* Platforms */}
            <Widget i={4} className="card p-5 md:col-span-6 md:p-6 lg:col-span-4">
              <div className="flex items-start justify-between">
                <h2 className="text-[15px] font-semibold tracking-[-0.01em]">
                  Applications by
                  <br />
                  platform
                </h2>
                <IconButton
                  label="Open applications"
                  onClick={() => navigate("applications")}
                  className="border border-line"
                >
                  <ArrowUpRight className="size-[18px]" />
                </IconButton>
              </div>
              <p className="mt-2 text-[34px] leading-none font-semibold tracking-[-0.03em]">
                {apps.length}
                <span className="ml-1.5 text-xs font-normal tracking-normal text-muted">
                  tracked applications
                </span>
              </p>
              <div className="mt-5">
                <PlatformBars apps={apps} height={140} />
              </div>
            </Widget>
          </>
        )}

        {/* To apply (notes) */}
        {(apps.length > 0 || notes.length > 0) && (
          <Widget
            i={5}
            className="card flex flex-col p-5 md:col-span-6 md:p-6 lg:order-last lg:col-span-4"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <span className="flex size-9 items-center justify-center rounded-[11px] bg-accent-soft text-accent">
                  <StickyNote className="size-[18px]" strokeWidth={1.75} />
                </span>
                <h2 className="text-[15px] font-semibold tracking-[-0.01em]">To apply</h2>
              </div>
              <IconButton
                label="Open notes"
                onClick={() => navigate("notes")}
                className="border border-line"
              >
                <ArrowUpRight className="size-[18px]" />
              </IconButton>
            </div>
            <p className="mt-3 text-[34px] leading-none font-semibold tracking-[-0.03em]">
              <CountUp value={toApply.length} delay={0.3} />
              <span className="ml-1.5 text-xs font-normal tracking-normal text-muted">
                saved notes waiting
              </span>
            </p>
            <p className="mt-5 text-xs font-medium text-muted">Upcoming deadlines</p>
            <ul className="mt-2 flex flex-col gap-1.5">
              {upcoming.length ? (
                upcoming.map((n) => {
                  const d = deadlineInfo(n.deadline)!;
                  const dt = new Date(n.deadline + "T12:00:00");
                  return (
                    <li key={n.id}>
                      <button
                        onClick={(e) => openNoteDetail(n.id, originFrom(e.currentTarget))}
                        className="press flex w-full items-center gap-3 rounded-[14px] bg-subtle p-2 pr-3 text-left hover:bg-fg/[0.06]"
                      >
                        <span
                          className={cx(
                            "flex size-11 shrink-0 flex-col items-center justify-center rounded-[11px] leading-none",
                            d.soon ? "bg-accent text-white" : "bg-card text-fg",
                          )}
                        >
                          <span
                            className={cx(
                              "text-[10px] font-semibold uppercase",
                              d.soon ? "text-white/80" : "text-muted",
                            )}
                          >
                            {dt.toLocaleDateString("en-US", { month: "short" })}
                          </span>
                          <span className="mt-0.5 text-base font-semibold tabular-nums">
                            {dt.getDate()}
                          </span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{n.title}</span>
                          <span
                            className={cx(
                              "block text-xs",
                              d.soon ? "font-medium text-accent" : "text-muted",
                            )}
                          >
                            {d.relative}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })
              ) : (
                <li className="rounded-[14px] bg-subtle px-3 py-4 text-center text-sm text-muted">
                  No upcoming deadlines
                </li>
              )}
            </ul>
            <div className="mt-auto pt-4">
              <Button variant="secondary" size="sm" onClick={() => navigate("notes")}>
                View notes <ArrowRight className="size-4" />
              </Button>
            </div>
          </Widget>
        )}

        {/* Recent */}
        {apps.length > 0 && (
          <Widget i={6} className="card p-3 md:col-span-6 md:p-4 lg:col-span-8">
            <div className="flex items-center justify-between px-2 pt-1 pb-2">
              <h2 className="text-lg font-semibold">Recent applications</h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate("applications")}
                className="text-muted hover:text-fg"
              >
                View all <ArrowUpRight className="size-4" />
              </Button>
            </div>
            <ul className="flex flex-col">
              {recent.map((a, i) => (
                <AppRow key={a.id} app={a} index={i} />
              ))}
            </ul>
          </Widget>
        )}
      </div>
    </div>
  );
}

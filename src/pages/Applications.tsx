import { AnimatePresence, motion, useDragControls } from "motion/react";
import { GripVertical, Kanban, List, Plus, Search, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import {
  applicationDateLabel,
  APPLICATION_TYPE_LABEL,
  formatDate,
  STAGES,
  STATUS_META,
  type Application,
  type Status,
} from "../lib/data";
import { originFrom, useStore } from "../lib/store";
import AppRow from "../components/AppRow";
import ApplicationTypeBadge from "../components/ApplicationTypeBadge";
import SelectMenu from "../components/SelectMenu";
import {
  Button,
  CompanyLogo,
  cx,
  EmptyIllustration,
  PlatformIcon,
  ProgressBar,
  Segmented,
  spring,
  StatusPill,
} from "../components/ui";

type Filter = "all" | Status;
const FILTERS: Filter[] = ["all", ...STAGES];

export default function Applications() {
  const { apps, openForm } = useStore();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [view, setView] = useState<"list" | "board">("list");
  const searchInput = useRef<HTMLInputElement>(null);
  const clearSearch = () => {
    setQ("");
    searchInput.current?.focus();
  };
  const resetFilter = () => {
    setFilter("all");
    searchInput.current?.focus();
  };

  const searched = useMemo(() => {
    const s = q.trim().toLowerCase();
    return apps.filter(
      (a) =>
        !s ||
        `${a.company} ${a.role} ${a.location} ${a.platform} ${a.applicationType ? APPLICATION_TYPE_LABEL[a.applicationType] : ""}`
          .toLowerCase()
          .includes(s),
    );
  }, [apps, q]);
  const filtered = filter === "all" ? searched : searched.filter((a) => a.status === filter);
  const count = (f: Filter) =>
    f === "all" ? searched.length : searched.filter((a) => a.status === f).length;

  return (
    <div>
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-[32px] font-semibold md:text-[40px]">Applications</h1>
          <p className="mt-1 text-sm text-muted">
            {apps.length} total · {apps.filter((a) => a.status === "interview").length} in
            interviews
          </p>
        </div>
        <Button
          onClick={(e) => openForm(null, originFrom(e.currentTarget))}
          className="hidden sm:inline-flex"
        >
          <Plus className="size-4" strokeWidth={2.25} /> Add application
        </Button>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] xl:grid-cols-[minmax(0,1fr)_300px_220px]">
        <div className="relative min-w-0 sm:col-span-2 xl:col-span-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
          <input
            ref={searchInput}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search company, role, or location"
            aria-label="Search applications"
            className="h-11 w-full rounded-[12px] border border-line bg-card pr-11 pl-10 text-[15px] outline-none transition-[border-color,box-shadow] placeholder:text-muted/70 hover:border-fg/20 focus:border-accent focus:shadow-[0_0_0_4px_var(--accent-soft)]"
          />
          <AnimatePresence>
            {q && (
              <motion.button
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6 }}
                onClick={clearSearch}
                aria-label="Clear search"
                className="press absolute top-0 right-0 flex size-11 items-center justify-center text-muted hover:text-fg"
              >
                <span className="flex size-5 items-center justify-center rounded-full bg-fg/10">
                  <X className="size-3" />
                </span>
              </motion.button>
            )}
          </AnimatePresence>
        </div>
        <SelectMenu
          label="Filter by status"
          value={filter}
          onChange={setFilter}
          options={FILTERS.map((status) => ({
            value: status,
            label: status === "all" ? "All statuses" : STATUS_META[status].label,
            count: count(status),
            dotClass: status === "all" ? "bg-fg/50" : STATUS_META[status].dot,
          }))}
        />
        <Segmented
          value={view}
          onChange={setView}
          className="sm:w-[220px]"
          options={[
            { value: "list", label: "List", icon: <List className="size-4" /> },
            { value: "board", label: "Board", icon: <Kanban className="size-4" /> },
          ]}
        />
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={view}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          {!filtered.length ? (
            <Empty
              hasRecords={apps.length > 0}
              filter={filter}
              query={q}
              onClearSearch={clearSearch}
              onResetFilter={resetFilter}
            />
          ) : view === "list" ? (
            <div className="card mt-4 p-2 md:p-3">
              <div className="hidden grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)_minmax(0,0.9fr)_minmax(124px,1fr)_auto] gap-x-4 px-3 pt-1 pb-2 text-xs font-medium text-muted md:grid">
                <span>Company</span>
                <span>Platform</span>
                <span>Date</span>
                <span>Status</span>
                <span className="w-[148px]">Progress</span>
              </div>
              <ul className="flex flex-col divide-y divide-line/60 md:divide-y-0">
                <AnimatePresence initial={false}>
                  {filtered.map((a, i) => (
                    <AppRow key={a.id} app={a} index={i} />
                  ))}
                </AnimatePresence>
              </ul>
            </div>
          ) : (
            <Board apps={filtered} filter={filter} />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function Empty({
  hasRecords,
  filter,
  query,
  onClearSearch,
  onResetFilter,
}: {
  hasRecords: boolean;
  filter: Filter;
  query: string;
  onClearSearch: () => void;
  onResetFilter: () => void;
}) {
  const { openForm } = useStore();
  const hasSearch = Boolean(query.trim());
  const hasFilter = filter !== "all";
  return (
    <motion.section
      aria-labelledby="applications-empty-title"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={spring}
      className="card mt-4 flex flex-col items-center px-6 py-14 text-center"
    >
      <EmptyIllustration />
      <h2 id="applications-empty-title" className="mt-6 text-xl font-semibold">
        {hasRecords ? "No matching applications" : "No applications yet"}
      </h2>
      <p className="mt-2 max-w-[340px] text-[15px] text-muted">
        {!hasRecords
          ? "Add your first internship application to start tracking your progress."
          : hasSearch && hasFilter
            ? "No applications match this search and status. Clear the search or reset the filter."
            : hasSearch
              ? "Try another company, role or location, or clear your search."
              : "None of your applications have this status. Reset the filter to see all applications."}
      </p>
      <div className="mt-6 flex w-full flex-col justify-center gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
        {hasRecords && hasSearch && <Button onClick={onClearSearch}>Clear search</Button>}
        {hasRecords && hasFilter && (
          <Button variant={hasSearch ? "secondary" : "primary"} onClick={onResetFilter}>
            Reset filter
          </Button>
        )}
        {!hasRecords && (
          <Button onClick={(e) => openForm(null, originFrom(e.currentTarget))}>
            <Plus className="size-4" /> Add application
          </Button>
        )}
      </div>
    </motion.section>
  );
}

function Board({ apps, filter }: { apps: Application[]; filter: Filter }) {
  const { setStatus, toast } = useStore();
  const [over, setOver] = useState<Status | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);

  const columnAt = (x: number, y: number): Status | null => {
    for (const el of document.elementsFromPoint(x, y)) {
      const s = (el as HTMLElement).dataset?.column as Status | undefined;
      if (s) return s;
    }
    return null;
  };

  return (
    <div className="no-scrollbar -mx-4 mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 md:mx-0 md:px-0">
      {(filter === "all" ? STAGES : [filter]).map((s) => {
        const items = apps.filter((a) => a.status === s);
        return (
          <div
            key={s}
            data-column={s}
            className={cx(
              "flex w-[78vw] max-w-[300px] shrink-0 snap-start flex-col rounded-[22px] border p-2.5 transition-colors duration-200 md:w-[272px]",
              over === s ? "border-accent bg-accent-soft" : "border-line bg-subtle/70",
            )}
          >
            <div data-column={s} className="flex items-center gap-2 px-2 pt-1 pb-2.5">
              <span className={cx("size-2 rounded-full", STATUS_META[s].dot)} />
              <span data-column={s} className="text-sm font-semibold">
                {STATUS_META[s].label}
              </span>
              <span className="ml-auto rounded-full bg-card px-2 py-0.5 text-xs text-muted tabular-nums">
                {items.length}
              </span>
            </div>
            <ul data-column={s} className="flex min-h-[140px] flex-1 flex-col gap-2">
              {items.map((a) => (
                <BoardCard
                  key={a.id}
                  app={a}
                  dragging={dragging === a.id}
                  onDragStart={() => setDragging(a.id)}
                  onDrag={(x, y) => setOver(columnAt(x, y))}
                  onDrop={async (x, y) => {
                    const target = columnAt(x, y);
                    setOver(null);
                    setDragging(null);
                    if (target && target !== a.status) {
                      if (!(await setStatus(a.id, target))) return;
                      toast(`${a.company} moved to ${STATUS_META[target].short}`);
                    }
                  }}
                />
              ))}
              {!items.length && (
                <li
                  data-column={s}
                  className="flex flex-1 items-center justify-center rounded-[16px] border border-dashed border-line px-4 py-8 text-center text-[13px] text-muted"
                >
                  Drag a card here
                </li>
              )}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

function BoardCard({
  app,
  dragging,
  onDragStart,
  onDrag,
  onDrop,
}: {
  app: Application;
  dragging: boolean;
  onDragStart: () => void;
  onDrag: (x: number, y: number) => void;
  onDrop: (x: number, y: number) => void;
}) {
  const { openDetail } = useStore();
  const controls = useDragControls();
  const moved = useRef(false);
  return (
    <motion.li
      layout
      layoutId={`board-${app.id}`}
      drag
      dragControls={controls}
      dragSnapToOrigin
      dragMomentum={false}
      onDragStart={() => {
        moved.current = true;
        onDragStart();
      }}
      onDrag={(e) => {
        const p = "touches" in e ? (e as TouchEvent).touches[0] : (e as PointerEvent);
        if (p) onDrag(p.clientX, p.clientY);
      }}
      onDragEnd={(e) => {
        const p = "changedTouches" in e ? (e as TouchEvent).changedTouches[0] : (e as PointerEvent);
        onDrop(p.clientX, p.clientY);
        setTimeout(() => (moved.current = false), 0);
      }}
      whileDrag={{
        scale: 1.03,
        rotate: 1.5,
        zIndex: 50,
        boxShadow: "0 24px 48px -16px rgb(0 0 0 / 0.3)",
      }}
      transition={spring}
      className={cx(
        "relative cursor-grab rounded-[16px] border border-line bg-card active:cursor-grabbing",
        dragging && "pointer-events-none",
      )}
      style={{ touchAction: "pan-y" }}
      onPointerDown={(e) => {
        // Mouse drags anywhere on the card; touch drags from the grip so the board can still scroll.
        if (e.pointerType === "mouse") controls.start(e);
      }}
    >
      <button
        onClick={(e) => !moved.current && openDetail(app.id, originFrom(e.currentTarget))}
        className="flex w-full flex-col gap-3 p-3 pr-10 text-left"
      >
        <div className="flex items-center gap-2.5">
          <CompanyLogo name={app.company} size={36} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{app.company}</p>
            <p className="truncate text-xs text-muted">{app.role}</p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs text-muted">
            <PlatformIcon platform={app.platform} className="size-3.5" />
            {applicationDateLabel(app.status)} {formatDate(app.dateApplied)}
          </span>
          <StatusPill status={app.status} />
        </div>
        <ProgressBar value={app.progress} status={app.status} />
        {app.applicationType && (
          <div><ApplicationTypeBadge type={app.applicationType} /></div>
        )}
      </button>
      <span
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse") controls.start(e);
        }}
        aria-hidden
        className="absolute top-1 right-1 flex size-11 touch-none items-center justify-center text-muted"
      >
        <GripVertical className="size-4" />
      </span>
    </motion.li>
  );
}

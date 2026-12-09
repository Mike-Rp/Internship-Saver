import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { formatDate, todayIso } from "../lib/data";
import { Button, cx, IconButton, inputCls } from "./ui";

interface Props {
  id: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  disabled?: boolean;
  error?: string;
  allowClear?: boolean;
}

function dateFor(iso: string) {
  return new Date(`${iso}T12:00:00`);
}
function isoFor(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function monthFor(iso: string) {
  const date = dateFor(iso);
  return new Date(date.getFullYear(), date.getMonth(), 1, 12);
}

export default function DatePicker({
  id,
  value,
  onChange,
  min,
  max,
  disabled,
  error,
  allowClear = true,
}: Props) {
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(value || todayIso());
  const [month, setMonth] = useState(() => monthFor(value || todayIso()));
  const [position, setPosition] = useState({ left: 12, top: 12, width: 336 });
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const popupId = useId();
  const headingId = useId();
  const today = todayIso();
  const allowed = (iso: string) => (!min || iso >= min) && (!max || iso <= max);
  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };
  const choose = (iso: string) => {
    onChange(iso);
    close();
  };

  const show = () => {
    let initial = value || today;
    if (min && initial < min) initial = min;
    if (max && initial > max) initial = max;
    setFocused(initial);
    setMonth(monthFor(initial));
    setOpen(true);
  };

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      if (!trigger.current) return;
      const rect = trigger.current.getBoundingClientRect();
      const width = Math.min(336, window.innerWidth - 24);
      const height = panel.current?.offsetHeight || 410;
      const below = window.innerHeight - rect.bottom - 20;
      const above = rect.top - 20;
      const top = below >= height || below >= above ? rect.bottom + 8 : rect.top - height - 8;
      setPosition({
        left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)),
        top: Math.max(
          12,
          Math.min(top, window.innerHeight - Math.min(height, window.innerHeight - 24) - 12),
        ),
        width,
      });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, month]);

  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLButtonElement>(`[data-date="${focused}"]`)?.focus();
  }, [open, focused, month]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (
        !panel.current?.contains(event.target as Node) &&
        !trigger.current?.contains(event.target as Node)
      )
        setOpen(false);
    };
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    // Handle Escape before the application sheet, so only the calendar closes.
    window.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("keydown", escape, true);
    };
  }, [open]);

  const changeMonth = (step: number) => {
    const next = new Date(month.getFullYear(), month.getMonth() + step, 1, 12);
    const end = new Date(next.getFullYear(), next.getMonth() + 1, 0, 12);
    if ((min && isoFor(end) < min) || (max && isoFor(next) > max)) return;
    let initial = isoFor(next);
    if (min && initial < min) initial = min;
    if (max && initial > max) initial = max;
    setMonth(next);
    setFocused(initial);
  };

  const moveDay = (event: KeyboardEvent<HTMLButtonElement>, iso: string) => {
    const date = dateFor(iso);
    const offsets: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
      Home: -date.getDay(),
      End: 6 - date.getDay(),
    };
    if (event.key === "PageUp" || event.key === "PageDown") {
      event.preventDefault();
      changeMonth(event.key === "PageUp" ? -1 : 1);
      return;
    }
    if (!(event.key in offsets)) return;
    event.preventDefault();
    date.setDate(date.getDate() + offsets[event.key]);
    const next = isoFor(date);
    if (!allowed(next)) return;
    setMonth(monthFor(next));
    setFocused(next);
  };

  const keepFocus = (event: KeyboardEvent<HTMLDivElement>) => {
    event.stopPropagation();
    if (event.key !== "Tab") return;
    const buttons = panel.current?.querySelectorAll<HTMLButtonElement>(
      'button:not(:disabled):not([tabindex="-1"])',
    );
    if (!buttons?.length) return;
    const first = buttons[0],
      last = buttons[buttons.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const start = new Date(month);
  start.setDate(1 - month.getDay());
  const days = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return { date, iso: isoFor(date) };
  });
  const previousMonthEnd = isoFor(new Date(month.getFullYear(), month.getMonth(), 0, 12));
  const nextMonthStart = isoFor(new Date(month.getFullYear(), month.getMonth() + 1, 1, 12));

  return (
    <>
      <button
        ref={trigger}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? popupId : undefined}
        aria-invalid={!!error}
        onClick={() => (open ? close() : show())}
        className={cx(
          inputCls(error),
          "press flex w-full items-center justify-between gap-3 text-left",
          !value && "text-muted",
        )}
      >
        <span>
          {value
            ? formatDate(value, { month: "short", day: "numeric", year: "numeric" })
            : "Choose a date"}
        </span>
        <CalendarDays
          aria-hidden
          className={cx("size-[18px] shrink-0", open ? "text-accent" : "text-muted")}
          strokeWidth={1.75}
        />
      </button>
      {open &&
        createPortal(
          <div
            ref={panel}
            id={popupId}
            role="dialog"
            aria-modal="true"
            aria-label="Choose date"
            onKeyDown={keepFocus}
            style={{ ...position, maxHeight: "calc(100dvh - 24px)" }}
            className="fixed z-[85] overflow-y-auto rounded-[20px] border border-line bg-card p-3 text-fg shadow-float"
          >
            <div className="mb-2 flex items-center justify-between px-1">
              <div>
                <p className="text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">
                  Choose a date
                </p>
                <p id={headingId} aria-live="polite" className="mt-0.5 text-[15px] font-semibold">
                  {month.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
                </p>
              </div>
              <div className="flex gap-0.5">
                <IconButton
                  type="button"
                  label="Previous month"
                  disabled={!!min && previousMonthEnd < min}
                  onClick={() => changeMonth(-1)}
                  className="text-muted hover:bg-subtle"
                >
                  <ChevronLeft className="size-[18px]" />
                </IconButton>
                <IconButton
                  type="button"
                  label="Next month"
                  disabled={!!max && nextMonthStart > max}
                  onClick={() => changeMonth(1)}
                  className="text-muted hover:bg-subtle"
                >
                  <ChevronRight className="size-[18px]" />
                </IconButton>
              </div>
            </div>
            <div role="grid" aria-labelledby={headingId}>
              <div role="row" className="grid grid-cols-7">
                {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((day) => (
                  <span
                    role="columnheader"
                    key={day}
                    className="flex h-8 items-center justify-center text-[11px] font-medium text-muted"
                  >
                    {day}
                  </span>
                ))}
              </div>
              {Array.from({ length: 6 }, (_, week) => (
                <div role="row" key={week} className="grid grid-cols-7">
                  {days.slice(week * 7, week * 7 + 7).map(({ date, iso }) => (
                    <div key={iso} role="gridcell" aria-selected={iso === value}>
                      <button
                        type="button"
                        data-date={iso}
                        tabIndex={iso === focused ? 0 : -1}
                        disabled={!allowed(iso)}
                        aria-label={date.toLocaleDateString("en-US", {
                          weekday: "long",
                          month: "long",
                          day: "numeric",
                          year: "numeric",
                        })}
                        aria-current={iso === today ? "date" : undefined}
                        onKeyDown={(event) => moveDay(event, iso)}
                        onClick={() => choose(iso)}
                        className={cx(
                          "press relative flex min-h-11 w-full items-center justify-center rounded-[12px] text-[13px] font-medium tabular-nums disabled:cursor-not-allowed disabled:opacity-25",
                          iso === value
                            ? "bg-accent text-white shadow-[0_4px_12px_-6px_var(--accent)]"
                            : "hover:bg-subtle",
                          iso !== value && date.getMonth() !== month.getMonth() && "text-muted/55",
                          iso !== value && iso === today && "bg-accent-soft text-accent",
                        )}
                      >
                        {date.getDate()}
                        {iso === today && (
                          <span
                            aria-hidden
                            className={cx(
                              "absolute bottom-1.5 size-1 rounded-full",
                              iso === value ? "bg-white" : "bg-accent",
                            )}
                          />
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              ))}
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-line pt-2">
              {allowClear ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => choose("")}
                  className="text-muted"
                >
                  Clear
                </Button>
              ) : (
                <span className="pl-2 text-xs text-muted">Select a day</span>
              )}
              <Button
                type="button"
                variant="ghost"
                disabled={!allowed(today)}
                onClick={() => choose(today)}
                className="text-accent hover:bg-accent-soft"
              >
                Today
              </Button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

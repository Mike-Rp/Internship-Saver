import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { Button, cx } from "./ui";

interface Option<T extends string> {
  value: T;
  label: string;
  count?: number;
  dotClass?: string;
}

interface Props<T extends string> {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: Option<T>[];
}

export default function SelectMenu<T extends string>({
  label,
  value,
  onChange,
  options,
}: Props<T>) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [position, setPosition] = useState({ left: 12, top: 12, width: 300, maxHeight: 432 });
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const menuId = useId();
  const selected = options.find((option) => option.value === value) ?? options[0];
  const show = (
    index = Math.max(
      0,
      options.findIndex((option) => option.value === value),
    ),
  ) => {
    setActive(index);
    setOpen(true);
    typed.current = { text: "", at: 0 };
  };
  const choose = (index: number) => {
    if (!options[index]) return;
    onChange(options[index].value);
    setOpen(false);
    trigger.current?.focus();
  };

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      if (!trigger.current) return;
      const rect = trigger.current.getBoundingClientRect();
      const width = Math.min(Math.max(rect.width, 300), window.innerWidth - 24);
      const below = window.innerHeight - rect.bottom - 20,
        above = rect.top - 20;
      const downward = below >= Math.min(432, options.length * 44 + 48) || below >= above;
      const maxHeight = Math.max(
        100,
        Math.min(432, downward ? below : above, window.innerHeight - 24),
      );
      setPosition({
        left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)),
        top: Math.max(12, downward ? rect.bottom + 8 : rect.top - maxHeight - 8),
        width,
        maxHeight,
      });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, options.length]);

  useEffect(() => {
    if (open)
      panel.current
        ?.querySelector<HTMLElement>(`[data-option-index="${active}"]`)
        ?.scrollIntoView?.({ block: "nearest" });
  }, [open, active]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (
        !trigger.current?.contains(event.target as Node) &&
        !panel.current?.contains(event.target as Node)
      )
        setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  const keyboard = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Tab") {
      setOpen(false);
      return;
    }
    if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      return;
    }
    if (["ArrowDown", "ArrowUp", "Home", "End", "Enter", " "].includes(event.key)) {
      event.preventDefault();
      if (!open) {
        show(event.key === "Home" ? 0 : event.key === "End" ? options.length - 1 : undefined);
        return;
      }
      if (event.key === "Enter" || event.key === " ") {
        choose(active);
        return;
      }
      if (event.key === "Home") setActive(0);
      else if (event.key === "End") setActive(options.length - 1);
      else
        setActive(
          (index) =>
            (index + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length,
        );
      return;
    }
    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const now = Date.now();
      const text =
        (now - typed.current.at < 700 ? typed.current.text : "") + event.key.toLowerCase();
      typed.current = { text, at: now };
      const index = options.findIndex((option) => option.label.toLowerCase().startsWith(text));
      if (index >= 0) {
        setActive(index);
        setOpen(true);
      }
    }
  };

  return (
    <>
      <Button
        ref={trigger}
        type="button"
        role="combobox"
        variant="secondary"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? menuId : undefined}
        aria-activedescendant={open ? `${menuId}-${active}` : undefined}
        onKeyDown={keyboard}
        onBlur={() => setOpen(false)}
        onClick={() => (open ? setOpen(false) : show())}
        style={
          open
            ? { borderColor: "var(--accent)", boxShadow: "0 0 0 4px var(--accent-soft)" }
            : undefined
        }
        className="w-full min-w-0 justify-between gap-3 text-left"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span className={cx("size-1.5 shrink-0 rounded-full", selected.dotClass ?? "bg-fg/50")} />
          <span className="truncate text-sm">{selected.label}</span>
          {selected.count !== undefined && (
            <span className="shrink-0 rounded-full bg-subtle px-2 py-0.5 text-[11px] text-muted tabular-nums">
              {selected.count}
            </span>
          )}
        </span>
        <ChevronDown
          aria-hidden
          strokeWidth={1.75}
          className={cx("size-4 shrink-0 text-muted transition-transform", open && "rotate-180")}
        />
      </Button>
      {open &&
        createPortal(
          <div
            ref={panel}
            style={position}
            className="fixed z-50 overflow-y-auto rounded-[18px] border border-line bg-card p-1.5 text-fg shadow-float"
            onPointerDown={(event) => event.preventDefault()}
          >
            <p
              aria-hidden
              className="px-3 pt-2 pb-1.5 text-[10px] font-semibold tracking-[0.1em] text-muted uppercase"
            >
              {label}
            </p>
            <div id={menuId} role="listbox" aria-label={label}>
              {options.map((option, index) => {
                const checked = option.value === value;
                return (
                  <div
                    key={option.value}
                    id={`${menuId}-${index}`}
                    role="option"
                    aria-selected={checked}
                    data-option-index={index}
                    onPointerMove={() => setActive(index)}
                    onClick={() => choose(index)}
                    className={cx(
                      "press flex min-h-11 cursor-pointer items-center gap-2.5 rounded-[12px] px-3 py-2 text-sm",
                      checked
                        ? "bg-accent-soft text-accent"
                        : active === index
                          ? "bg-subtle text-fg"
                          : "text-fg hover:bg-subtle",
                    )}
                  >
                    <span
                      aria-hidden
                      className={cx(
                        "size-1.5 shrink-0 rounded-full",
                        option.dotClass ?? "bg-fg/50",
                      )}
                    />
                    <span className="min-w-0 flex-1 leading-snug">{option.label}</span>
                    {option.count !== undefined && (
                      <span
                        className={cx(
                          "min-w-6 shrink-0 rounded-full px-1.5 py-0.5 text-center text-[11px] tabular-nums",
                          checked ? "bg-accent/10 text-accent" : "bg-subtle text-muted",
                        )}
                      >
                        {option.count}
                      </span>
                    )}
                    <span className="flex size-4 shrink-0 items-center justify-center">
                      {checked && <Check aria-hidden className="size-3.5" strokeWidth={2.5} />}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

import { motion } from "motion/react";
import { useRef } from "react";
import { X } from "lucide-react";
import { cx, IconButton, spring } from "./ui";

interface Props {
  src: string;
  position: number;
  total: number;
  context: string;
  onOpen: () => void;
  onRemove?: () => void;
  loading?: boolean;
  wide?: boolean;
  className?: string;
  badge?: string;
}

export default function ScreenshotThumbnail({
  src,
  position,
  total,
  context,
  onOpen,
  onRemove,
  loading = false,
  wide = false,
  className,
  badge,
}: Props) {
  const root = useRef<HTMLDivElement>(null);
  const openButton = useRef<HTMLButtonElement>(null);
  const description = `screenshot ${position} of ${total} for ${context}`;
  const focusStyle =
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent";
  const remove = () => {
    const gallery = root.current?.parentElement;
    const buttons = Array.from(
      gallery?.querySelectorAll<HTMLButtonElement>("[data-screenshot-open]") ?? [],
    );
    const index = buttons.indexOf(openButton.current!);
    const next =
      buttons.slice(index + 1).find((button) => !button.disabled) ??
      buttons
        .slice(0, index)
        .reverse()
        .find((button) => !button.disabled) ??
      gallery?.parentElement?.querySelector<HTMLButtonElement>("[data-screenshot-upload]");
    onRemove?.();
    next?.focus();
  };
  return (
    <motion.div
      ref={root}
      layout
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.85 }}
      transition={spring}
      className={cx(
        "relative min-h-11 min-w-11 overflow-hidden rounded-[12px] border border-line bg-subtle",
        wide ? "aspect-[16/9]" : "aspect-[4/3]",
        className,
      )}
    >
      <button
        ref={openButton}
        data-screenshot-open
        type="button"
        disabled={loading}
        aria-busy={loading || undefined}
        aria-haspopup="dialog"
        aria-label={`Open ${description}`}
        title={`Open ${description}`}
        onClick={onOpen}
        className={cx(
          "press block size-full min-h-11 min-w-11 overflow-hidden rounded-[inherit] hover:opacity-90 disabled:cursor-wait",
          focusStyle,
        )}
      >
        <img
          src={src}
          alt=""
          className={cx(
            "size-full object-cover transition-opacity duration-300",
            loading ? "opacity-0" : "opacity-100",
          )}
        />
        {badge && (
          <span
            aria-hidden
            className="pointer-events-none absolute right-1.5 bottom-1.5 rounded-full bg-black/65 px-2 py-0.5 text-xs font-semibold text-white"
          >
            {badge}
          </span>
        )}
      </button>
      {loading && (
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden bg-subtle">
          <motion.div
            className="absolute inset-y-0 w-2/3 bg-gradient-to-r from-transparent via-fg/[0.07] to-transparent"
            initial={{ x: "-100%" }}
            animate={{ x: "200%" }}
            transition={{ duration: 1, repeat: Infinity, ease: "easeInOut" }}
          />
        </div>
      )}
      {onRemove && (
        <IconButton
          type="button"
          label={`Remove ${description}`}
          onClick={remove}
          className={cx(
            "absolute top-0 right-0 z-10 size-11 rounded-[12px] text-white hover:bg-black/20",
            focusStyle,
          )}
        >
          <span
            aria-hidden
            className="flex size-6 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur"
          >
            <X className="size-3.5" />
          </span>
        </IconButton>
      )}
    </motion.div>
  );
}

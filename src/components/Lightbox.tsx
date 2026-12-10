import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import useDialogFocus from "../lib/useDialogFocus";
import { createPortal } from "react-dom";
import { IconButton, spring } from "./ui";

/** Full-screen image viewer: swipe or arrow keys to navigate, double-tap or button to zoom. */
export default function Lightbox({
  images,
  index,
  onChange,
}: {
  images: string[];
  index: number | null;
  onChange: (i: number | null) => void;
}) {
  const [dir, setDir] = useState(0);
  const [zoom, setZoom] = useState(false);
  const n = images.length;
  const dialogRef = useRef<HTMLDivElement>(null);
  const positionId = useId();
  const helpId = useId();
  const open = index !== null && !!images[index];
  const { isTop } = useDialogFocus({
    open,
    container: dialogRef,
    onClose: () => onChange(null),
    priority: 90,
  });
  const go = (step: number) => {
    if (index === null || n < 2) return;
    setDir(step);
    setZoom(false);
    onChange((index + step + n) % n);
  };

  useEffect(() => {
    if (!open) return setZoom(false);
    const onKey = (e: KeyboardEvent) => {
      if (!isTop() || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        go(1);
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        go(-1);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  // Zooming or removing images can remove the currently focused navigation button.
  useLayoutEffect(() => {
    if (open && isTop() && !dialogRef.current?.contains(document.activeElement)) {
      dialogRef.current
        ?.querySelector<HTMLButtonElement>("[data-dialog-initial-focus]")
        ?.focus({ preventScroll: true });
    }
  }, [open, zoom, n, index]);

  return createPortal(
    <AnimatePresence>
      {index !== null && images[index] && (
        <motion.div
          ref={dialogRef}
          tabIndex={-1}
          className="fixed inset-0 z-[90] flex flex-col bg-black/92 backdrop-blur-xl"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          role="dialog"
          aria-modal="true"
          aria-label="Image viewer"
          aria-describedby={`${positionId} ${helpId}`}
        >
          <p id={helpId} className="sr-only">
            {n > 1 ? "Use the Left and Right arrow keys to change images. " : ""}Press Escape to
            close the image viewer.
          </p>
          <div className="pt-safe relative z-10 flex items-center justify-between px-3 text-white">
            <p
              id={positionId}
              role="status"
              aria-live="polite"
              aria-atomic="true"
              className="pl-2 text-sm font-medium text-white/80 tabular-nums"
            >
              <span aria-hidden="true">
                {index + 1} / {n}
              </span>
              <span className="sr-only">
                Image {index + 1} of {n}
              </span>
            </p>
            <div className="flex items-center">
              <IconButton
                label={zoom ? "Zoom out" : "Zoom in"}
                aria-pressed={zoom}
                onClick={() => setZoom((z) => !z)}
                className="text-white hover:bg-white/10"
              >
                {zoom ? <ZoomOut className="size-5" /> : <ZoomIn className="size-5" />}
              </IconButton>
              <IconButton
                label="Close image"
                data-dialog-initial-focus
                aria-keyshortcuts="Escape"
                onClick={() => onChange(null)}
                className="text-white hover:bg-white/10"
              >
                <X className="size-5" />
              </IconButton>
            </div>
          </div>
          <div
            className="relative flex flex-1 items-center justify-center overflow-hidden p-4"
            onClick={() => !zoom && onChange(null)}
          >
            <AnimatePresence mode="popLayout" initial={false} custom={dir}>
              <motion.div
                key={images[index]}
                custom={dir}
                variants={{
                  enter: (d: number) => ({ opacity: 0, x: d * 80 }),
                  center: { opacity: 1, x: 0 },
                  exit: (d: number) => ({ opacity: 0, x: d * -80 }),
                }}
                initial="enter"
                animate="center"
                exit="exit"
                transition={spring}
                className="flex max-h-full max-w-full items-center justify-center"
              >
                <motion.img
                  src={images[index]}
                  alt={`Image ${index + 1} of ${n}`}
                  draggable={false}
                  onClick={(e) => e.stopPropagation()}
                  onDoubleClick={() => setZoom((z) => !z)}
                  animate={{ scale: zoom ? 2.2 : 1 }}
                  transition={spring}
                  drag={zoom ? true : n > 1 ? "x" : false}
                  dragSnapToOrigin={!zoom}
                  dragElastic={zoom ? 0.1 : 0.5}
                  dragConstraints={
                    zoom
                      ? { left: -300, right: 300, top: -240, bottom: 240 }
                      : { left: 0, right: 0 }
                  }
                  onDragEnd={(_, info) => {
                    if (zoom) return;
                    if (info.offset.x < -70 || info.velocity.x < -500) go(1);
                    else if (info.offset.x > 70 || info.velocity.x > 500) go(-1);
                  }}
                  className={`max-h-[calc(100dvh-140px)] max-w-full touch-none rounded-[16px] object-contain shadow-2xl select-none ${zoom ? "cursor-grab" : "cursor-zoom-in"}`}
                />
              </motion.div>
            </AnimatePresence>
            {n > 1 && !zoom && (
              <>
                <IconButton
                  label="Previous image"
                  aria-keyshortcuts="ArrowLeft"
                  onClick={(e) => {
                    e.stopPropagation();
                    go(-1);
                  }}
                  className="absolute left-3 bg-white/10 text-white hover:bg-white/20"
                >
                  <ChevronLeft className="size-5" />
                </IconButton>
                <IconButton
                  label="Next image"
                  aria-keyshortcuts="ArrowRight"
                  onClick={(e) => {
                    e.stopPropagation();
                    go(1);
                  }}
                  className="absolute right-3 bg-white/10 text-white hover:bg-white/20"
                >
                  <ChevronRight className="size-5" />
                </IconButton>
              </>
            )}
          </div>
          <div className="pb-safe flex h-12 items-center justify-center gap-1.5">
            {n > 1 &&
              images.map((src, i) => (
                <span
                  key={src + i}
                  className={`h-1.5 rounded-full transition-all duration-300 ${i === index ? "w-5 bg-white" : "w-1.5 bg-white/35"}`}
                />
              ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

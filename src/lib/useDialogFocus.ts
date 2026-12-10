import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  type RefObject,
} from "react";

export const DialogDepthContext = createContext(0);

type Layer = {
  node: HTMLElement;
  priority: number;
  depth: number;
  order: number;
  close: () => void;
  restore: HTMLElement[];
  last: HTMLElement | null;
};

const layers: Layer[] = [];
let order = 0;
let previousOverflow = "";

function topLayer() {
  return layers.reduce<Layer | undefined>(
    (top, layer) =>
      !top ||
      layer.priority > top.priority ||
      (layer.priority === top.priority &&
        (layer.depth > top.depth || (layer.depth === top.depth && layer.order > top.order)))
        ? layer
        : top,
    undefined,
  );
}

function available(node: HTMLElement) {
  if (
    !node.isConnected ||
    node.matches(":disabled") ||
    node.closest('[hidden], [inert], [aria-hidden="true"]')
  )
    return false;
  for (let parent: HTMLElement | null = node; parent; parent = parent.parentElement) {
    const style = getComputedStyle(parent);
    if (
      style.display === "none" ||
      style.visibility === "hidden" ||
      style.visibility === "collapse"
    )
      return false;
  }
  return true;
}

function tabbable(node: HTMLElement) {
  return Array.from(
    node.querySelectorAll<HTMLElement>(
      'a[href], area[href], button, input:not([type="hidden"]), select, textarea, [tabindex], [contenteditable="true"], audio[controls], video[controls], summary',
    ),
  ).filter((element) => element.tabIndex >= 0 && available(element));
}

function focusInside(layer: Layer) {
  const target =
    layer.last && layer.node.contains(layer.last) && available(layer.last)
      ? layer.last
      : (tabbable(layer.node)[0] ?? layer.node);
  target.focus({ preventScroll: true });
}

function syncLayers() {
  const top = topLayer();
  for (const layer of layers) {
    const inactive = layer !== top;
    layer.node.toggleAttribute("inert", inactive);
    if (inactive) layer.node.setAttribute("aria-hidden", "true");
    else layer.node.removeAttribute("aria-hidden");
    layer.node.setAttribute("aria-modal", String(!inactive));
  }
}

function keydown(event: KeyboardEvent) {
  const top = topLayer();
  if (!top || event.defaultPrevented) return;
  if (event.key === "Escape") {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat) top.close();
    return;
  }
  if (event.key !== "Tab") return;
  const stops = tabbable(top.node);
  const first = stops[0];
  const last = stops[stops.length - 1];
  const active = document.activeElement;
  if (!first) {
    event.preventDefault();
    top.node.focus({ preventScroll: true });
  } else if (
    !top.node.contains(active) ||
    active === top.node ||
    (event.shiftKey ? active === first : active === last)
  ) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus({ preventScroll: true });
  }
}

function focusin(event: FocusEvent) {
  const top = topLayer();
  if (!top) return;
  const target = event.target as HTMLElement;
  if (top.node.contains(target)) top.last = target;
  else focusInside(top);
}

/** One focus owner for all modal portals, including calendars and screenshot viewers. */
export default function useDialogFocus({
  open,
  container,
  onClose,
  priority,
  initialFocus,
  returnFocus,
  variant,
}: {
  open: boolean;
  container: RefObject<HTMLDivElement | null>;
  onClose: () => void;
  priority: number;
  initialFocus?: (node: HTMLDivElement) => HTMLElement | null;
  returnFocus?: () => HTMLElement | null;
  variant?: string;
}) {
  const depth = useContext(DialogDepthContext);
  const latest = useRef({ onClose, initialFocus, returnFocus });
  latest.current = { onClose, initialFocus, returnFocus };
  const registered = useRef(false);
  const pendingRestore = useRef<(() => void) | null>(null);
  const sessionRestore = useRef<HTMLElement[]>([]);
  const trigger = useRef<HTMLElement | null>(null);
  if (!open) sessionRestore.current = [];
  // Capture before child layout effects move focus into a simultaneously mounted dialog.
  if (
    open &&
    !registered.current &&
    !trigger.current &&
    document.activeElement instanceof HTMLElement
  )
    trigger.current = document.activeElement;

  useLayoutEffect(() => {
    const node = container.current;
    if (!open || !node) return;
    registered.current = true;
    const previous = topLayer();
    const opener =
      latest.current.returnFocus?.() ??
      trigger.current ??
      (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    const layer: Layer = {
      node,
      priority,
      depth,
      order: ++order,
      close: () => latest.current.onClose(),
      restore: [
        ...new Set([
          ...(opener ? [opener] : []),
          ...sessionRestore.current,
          ...(previous?.restore ?? []),
        ]),
      ],
      last: null,
    };
    sessionRestore.current = layer.restore;
    if (!layers.length) {
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", keydown);
      document.addEventListener("focusin", focusin, true);
    }
    layers.push(layer);
    syncLayers();
    if (topLayer() === layer) {
      const preferred =
        latest.current.initialFocus?.(node) ??
        node.querySelector<HTMLElement>("[data-dialog-initial-focus], [autofocus]");
      if (preferred && available(preferred)) preferred.focus({ preventScroll: true });
      else focusInside(layer);
    }
    return () => {
      const wasTop = topLayer() === layer;
      layers.splice(layers.indexOf(layer), 1);
      registered.current = false;
      trigger.current = null;
      // Exiting motion content stays mounted briefly; it must no longer accept focus.
      node.setAttribute("inert", "");
      node.setAttribute("aria-hidden", "true");
      node.setAttribute("aria-modal", "false");
      syncLayers();
      if (!layers.length) {
        document.body.style.overflow = previousOverflow;
        window.removeEventListener("keydown", keydown);
        document.removeEventListener("focusin", focusin, true);
      }
      if (wasTop) {
        pendingRestore.current = () => {
          const next = topLayer();
          const target = layer.restore.find(
            (element) =>
              element !== document.body &&
              available(element) &&
              (!next || next.node.contains(element)),
          );
          if (target) target.focus({ preventScroll: true });
          else if (next) focusInside(next);
          else if (node.contains(document.activeElement))
            (document.activeElement as HTMLElement).blur();
        };
      }
    };
  }, [open, container, priority, depth, variant]);

  // Restore after React's commit-time selection restoration, including motion exit content.
  useEffect(
    () => () => {
      pendingRestore.current?.();
      pendingRestore.current = null;
    },
    [open, priority, depth, variant],
  );

  return { depth: depth + 1, isTop: () => topLayer()?.node === container.current };
}

import { animate, motion, useInView } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { PLATFORM_META, type Application, type Platform } from "../lib/data";
import { cx, PlatformIcon } from "./ui";

export function useCountUp(target: number, { decimals = 0, delay = 0, duration = 1.2 } = {}) {
  const [v, setV] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduce =
    typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  useEffect(() => {
    if (!inView) return;
    if (reduce) return setV(target);
    const c = animate(0, target, { duration, delay, ease: [0.32, 0.72, 0, 1], onUpdate: setV });
    return () => c.stop();
  }, [inView, target, delay, duration, reduce]);
  return { ref, text: v.toFixed(decimals) };
}

export function CountUp({
  value,
  decimals = 0,
  delay = 0,
  suffix = "",
}: {
  value: number;
  decimals?: number;
  delay?: number;
  suffix?: string;
}) {
  const { ref, text } = useCountUp(value, { decimals, delay });
  return (
    <span ref={ref} className="tabular-nums">
      {text}
      {suffix}
    </span>
  );
}

/** Segmented semi-circle gauge in the style of chunky radial bricks. */
export function SemiGauge({
  value,
  max,
  segments = 20,
  delay = 0.2,
  className,
}: {
  value: number;
  max: number;
  segments?: number;
  delay?: number;
  className?: string;
}) {
  const filled = Math.round((Math.min(value, max) / max) * segments);
  const cx0 = 150;
  const cy0 = 150;
  const r1 = 104;
  const r2 = 134;
  const ref = useRef<SVGSVGElement>(null);
  const inView = useInView(ref, { once: true });
  return (
    <svg ref={ref} viewBox="0 0 300 160" className={cx("w-full", className)} aria-hidden>
      {Array.from({ length: segments }).map((_, i) => {
        const t = Math.PI - ((i + 0.5) / segments) * Math.PI;
        const p = (r: number) => ({ x: cx0 + r * Math.cos(t), y: cy0 - r * Math.sin(t) });
        const a = p(r1);
        const b = p(r2);
        return (
          <g key={i}>
            <line
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              strokeWidth={13}
              strokeLinecap="round"
              className="stroke-track"
            />
            {i < filled && (
              <motion.line
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                strokeWidth={13}
                strokeLinecap="round"
                stroke="#E8693F"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={inView ? { pathLength: 1, opacity: 1 } : {}}
                transition={{ type: "spring", bounce: 0, duration: 0.5, delay: delay + i * 0.045 }}
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** Dark ring gauge: orange arc for the value, dots for the remainder. */
export function RingGauge({
  value,
  size = 168,
  delay = 0.3,
}: {
  value: number;
  size?: number;
  delay?: number;
}) {
  const r = 66;
  const c = 2 * Math.PI * r;
  const ref = useRef<SVGSVGElement>(null);
  const inView = useInView(ref, { once: true });
  const endAngle = (value / 100) * 360;
  const dots = [];
  for (let a = endAngle + 22; a < 360 - 8; a += 24) dots.push(a);
  return (
    <svg
      ref={ref}
      viewBox="0 0 160 160"
      width={size}
      height={size}
      aria-hidden
      className="max-w-full"
    >
      <circle cx="80" cy="80" r={r} fill="none" stroke="rgb(255 255 255 / 0.06)" strokeWidth="14" />
      <motion.circle
        cx="80"
        cy="80"
        r={r}
        fill="none"
        stroke="#E8693F"
        strokeWidth="14"
        strokeLinecap="round"
        transform="rotate(-90 80 80)"
        strokeDasharray={c}
        initial={{ strokeDashoffset: c }}
        animate={inView ? { strokeDashoffset: c * (1 - value / 100) } : {}}
        transition={{ type: "spring", bounce: 0, duration: 1.4, delay }}
      />
      {dots.map((a, i) => {
        const rad = ((a - 90) * Math.PI) / 180;
        return (
          <motion.circle
            key={a}
            cx={80 + r * Math.cos(rad)}
            cy={80 + r * Math.sin(rad)}
            r="4.5"
            fill="#fff"
            initial={{ opacity: 0, scale: 0 }}
            animate={inView ? { opacity: 0.9, scale: 1 } : {}}
            transition={{
              type: "spring",
              bounce: 0.3,
              duration: 0.5,
              delay: delay + 0.6 + i * 0.05,
            }}
            style={{ transformOrigin: `${80 + r * Math.cos(rad)}px ${80 + r * Math.sin(rad)}px` }}
          />
        );
      })}
    </svg>
  );
}

/** Activity squares from recorded timeline events. */
export function Heatmap({ apps, weeks = 14 }: { apps: Application[]; weeks?: number }) {
  const cells = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of apps)
      for (const d of Object.values(a.timeline)) if (d) counts.set(d, (counts.get(d) ?? 0) + 1);
    const out: number[][] = [];
    const today = new Date();
    today.setHours(12, 0, 0, 0);
    for (let w = weeks - 1; w >= 0; w--) {
      const col: number[] = [];
      for (let d = 0; d < 7; d++) {
        const date = new Date(today);
        date.setDate(today.getDate() - (w * 7 + (6 - d)));
        const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
        col.push(Math.min(3, counts.get(iso) ?? 0));
      }
      out.push(col);
    }
    return out;
  }, [apps, weeks]);
  const tone = ["bg-track", "bg-accent/25", "bg-accent/55", "bg-accent"];
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true });
  return (
    <div ref={ref}>
      <div
        className="grid grid-flow-col grid-rows-7 gap-[3px]"
        style={{ gridTemplateColumns: `repeat(${weeks}, minmax(0,1fr))` }}
      >
        {cells.flatMap((col, w) =>
          col.map((v, d) => (
            <motion.div
              key={`${w}-${d}`}
              className={cx("aspect-[1.6/1] rounded-[3px]", tone[v])}
              initial={{ opacity: 0, scale: 0.6 }}
              animate={inView ? { opacity: 1, scale: 1 } : {}}
              transition={{
                type: "spring",
                bounce: 0,
                duration: 0.4,
                delay: 0.1 + w * 0.025 + d * 0.01,
              }}
            />
          )),
        )}
      </div>
      <div className="mt-3 flex items-center justify-end gap-1.5 text-[11px] text-muted">
        Less
        {tone.map((t) => (
          <span key={t} className={cx("h-2.5 w-4 rounded-[3px]", t)} />
        ))}
        More
      </div>
    </div>
  );
}

export function PlatformBars({ apps, height = 168 }: { apps: Application[]; height?: number }) {
  const platforms: Platform[] = ["jobstreet", "linkedin", "facebook", "email", "other"];
  const counts = platforms.map((p) => apps.filter((a) => a.platform === p).length);
  const total = apps.length;
  const max = Math.max(0, ...counts);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true });
  return (
    <div ref={ref}>
      {!total && (
        <p className="mb-4 rounded-[14px] bg-subtle px-3 py-4 text-sm text-muted">
          No applications yet. Add an application to see where your opportunities come from.
        </p>
      )}
      <ul aria-label="Applications by platform" className="grid grid-cols-5 gap-2">
        {platforms.map((p, i) => {
          const hi = max > 0 && counts[i] === max;
          const pct = total ? Math.round((counts[i] / total) * 100) : null;
          const label = PLATFORM_META[p].label;
          return (
            <li
              key={p}
              aria-label={`${label}: ${counts[i]} ${counts[i] === 1 ? "application" : "applications"}${pct === null ? "; no data yet" : ` (${pct}%)`}`}
              className="min-w-0"
            >
              <div aria-hidden="true" className="flex flex-col items-stretch">
                <span className="text-center text-sm font-semibold tabular-nums">{counts[i]}</span>
                <span
                  className={cx(
                    "mb-2 text-center text-[11px] tabular-nums",
                    hi ? "font-semibold text-fg" : "text-muted",
                  )}
                >
                  {pct === null ? "—" : `${pct}%`}
                </span>
                <div
                  className="relative overflow-hidden rounded-[14px] bg-subtle"
                  style={{ height }}
                >
                  <motion.div
                    className={cx(
                      "absolute inset-x-0 bottom-0 rounded-[14px]",
                      hi ? "bg-accent" : "hatch",
                    )}
                    initial={{ height: 0 }}
                    animate={
                      inView ? { height: counts[i] ? `${(counts[i] / max) * 92}%` : "0%" } : {}
                    }
                    transition={{
                      type: "spring",
                      bounce: 0,
                      duration: 0.9,
                      delay: 0.15 + i * 0.08,
                    }}
                  />
                </div>
                <span
                  className={cx(
                    "mt-2 flex flex-col items-center justify-center gap-1 text-center text-[11px]",
                    hi ? "font-semibold text-fg" : "text-muted",
                  )}
                >
                  <PlatformIcon platform={p} className="size-3.5 shrink-0" />
                  <span className="w-full wrap-anywhere">{label}</span>
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

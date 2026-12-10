import { useReducedMotion } from "motion/react";
import { cx, LogoMark } from "./ui";

interface Props {
  embedded?: boolean;
}

export default function WorkspaceSkeleton({ embedded = false }: Props) {
  const animate = useReducedMotion() === false;
  const block = (className: string) => (
    <div
      className={cx(
        "rounded-full bg-subtle",
        animate && "motion-safe:animate-pulse motion-reduce:animate-none",
        className,
      )}
    />
  );
  const content = (
    <>
      <div className="flex items-end justify-between gap-6">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          {block("h-3 w-32")}
          {block("h-8 w-3/4 max-w-72 md:h-10")}
          {block("h-3 w-1/2 max-w-48")}
        </div>
        {block("hidden h-11 w-40 shrink-0 rounded-[12px] sm:block")}
      </div>

      <div className="mt-6 grid gap-4 md:mt-8 md:grid-cols-6 lg:grid-cols-12">
        <div className="card p-5 md:col-span-6 md:p-6 lg:col-span-5 lg:row-span-2">
          <div className="flex items-center justify-between">
            {block("h-5 w-40")}
            {block("size-9")}
          </div>
          {block("mt-5 h-11 w-full rounded-[16px]")}
          <div className="mx-auto mt-8 mb-6 flex h-32 w-full max-w-60 items-end justify-center overflow-hidden">
            <div
              className={cx(
                "h-32 w-full rounded-t-full border-[16px] border-b-0 border-subtle",
                animate && "motion-safe:animate-pulse motion-reduce:animate-none",
              )}
            />
          </div>
          <div className="flex flex-col items-center gap-2">
            {block("h-10 w-20")}
            {block("h-3 w-32")}
          </div>
          <div className="mt-6 grid grid-cols-3 gap-2.5">
            {[0, 1, 2].map((index) => (
              <div key={index} className="rounded-[18px] border border-line/60 p-3">
                {block("h-4 w-10")}
                {block("mt-4 h-3 w-full")}
                {block("mt-2 h-7 w-10")}
              </div>
            ))}
          </div>
        </div>

        <div className="card p-5 md:col-span-3 md:p-6 lg:col-span-4">
          {block("h-4 w-28")}
          {block("mt-5 h-9 w-20")}
          <div className="mt-5 grid grid-cols-7 gap-1.5">
            {Array.from({ length: 28 }, (_, index) => (
              <div key={index}>{block("h-3.5 w-full rounded-[4px]")}</div>
            ))}
          </div>
        </div>
        <div className="card p-5 md:col-span-3 md:p-6 lg:col-span-3">
          {block("h-4 w-24")}
          <div
            className={cx(
              "mx-auto mt-6 size-28 rounded-full border-[12px] border-subtle",
              animate && "motion-safe:animate-pulse motion-reduce:animate-none",
            )}
          />
          {block("mx-auto mt-4 h-3 w-20")}
        </div>
        <div className="card p-5 md:col-span-6 md:p-6 lg:col-span-7">
          {block("h-4 w-36")}
          <div className="mt-5 space-y-3">
            {[0, 1, 2].map((index) => (
              <div key={index} className="flex items-center gap-3">
                {block("size-10 shrink-0 rounded-[12px]")}
                <div className="flex-1 space-y-2">
                  {block("h-3.5 w-3/4")}
                  {block("h-2.5 w-1/2")}
                </div>
                {block("h-6 w-16")}
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );

  return (
    <div className={embedded ? "w-full min-w-0" : "min-h-dvh bg-bg text-fg"}>
      {/* Keep the live announcement outside the busy, decorative content. */}
      <p role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {embedded ? "Loading page…" : "Loading your workspace…"}
      </p>
      <section aria-label={embedded ? "Page loading" : "Workspace loading"} aria-busy="true">
        {embedded ? (
          <div aria-hidden="true">{content}</div>
        ) : (
          <div aria-hidden="true" className="flex min-h-dvh">
            <div className="hidden w-[76px] shrink-0 flex-col border-r border-line bg-card/60 p-3.5 md:flex lg:w-[248px]">
              <div className="flex h-11 items-center gap-3">
                <LogoMark />
                {block("hidden h-4 w-32 lg:block")}
              </div>
              <div className="mt-7 space-y-3">
                {[0, 1, 2, 3, 4].map((index) => (
                  <div key={index} className="flex h-11 items-center gap-3 rounded-[12px] px-2">
                    {block("size-5 shrink-0 rounded-[6px]")}
                    {block("hidden h-3.5 w-28 lg:block")}
                  </div>
                ))}
              </div>
              <div className="mt-auto flex items-center gap-3 rounded-[16px] border border-line p-2">
                {block("size-9 shrink-0")}
                <div className="hidden flex-1 space-y-2 lg:block">
                  {block("h-3 w-24")}
                  {block("h-2.5 w-32")}
                </div>
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="pt-safe border-b border-line bg-card/60 md:hidden">
                <div className="flex h-14 items-center gap-3 px-4">
                  <LogoMark size={28} />
                  {block("h-4 w-32")}
                  {block("ml-auto size-8")}
                </div>
              </div>
              <div className="mx-auto w-full max-w-[1200px] px-4 pt-5 pb-[calc(env(safe-area-inset-bottom)+104px)] md:px-8 md:pt-10 md:pb-12">
                {content}
              </div>
              <div className="pb-safe fixed inset-x-0 bottom-0 border-t border-line bg-card md:hidden">
                <div className="flex h-[68px] items-center justify-around px-4">
                  {[0, 1, 2, 3, 4].map((index) => (
                    <div key={index} className="flex flex-col items-center gap-2">
                      {block("size-5 rounded-[6px]")}
                      {block("h-2 w-9")}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

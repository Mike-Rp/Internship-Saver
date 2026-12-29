import { useEffect, useId, useRef, useState } from "react";

export default function ArchiveDescription({ text }: { text: string }) {
  const id = useId();
  const paragraph = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflow, setOverflow] = useState(false);

  useEffect(() => {
    const element = paragraph.current;
    if (!element) return;
    const details = element.closest("details");
    function measure() {
      if (!element?.clientWidth) return;
      setOverflow(element.scrollWidth > element.clientWidth);
    }
    function onToggle() {
      if (!details?.open) setExpanded(false);
      else measure();
    }
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    observer?.observe(element);
    details?.addEventListener("toggle", onToggle);
    measure();
    return () => {
      observer?.disconnect();
      details?.removeEventListener("toggle", onToggle);
    };
  }, [text, expanded]);

  return (
    <>
      <p
        ref={paragraph}
        id={id}
        className={`text-sm leading-relaxed ${expanded ? "whitespace-pre-wrap" : "truncate"}`}
      >
        {text}
      </p>
      {(expanded || overflow || text.includes("\n")) && (
        <button
          type="button"
          aria-controls={id}
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
          className="press min-h-11 rounded-lg text-sm font-medium text-fg hover:text-accent"
        >
          {expanded ? "See less" : "See more"}
        </button>
      )}
    </>
  );
}

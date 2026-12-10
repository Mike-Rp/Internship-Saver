import { useId } from "react";
import { Button } from "./ui";

export default function SaveError({
  onRetry,
  busy,
  message = "Your changes were not saved. Your draft is still here. Retry to save your changes.",
  retryLabel = "Retry save",
}: {
  onRetry: () => void;
  busy: boolean;
  message?: string;
  retryLabel?: string;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-3 rounded-[16px] border border-accent/30 bg-accent-soft p-3 sm:flex-row sm:items-center">
      <p id={id} role="alert" className="min-w-0 flex-1 text-sm leading-relaxed wrap-anywhere">
        {message}
      </p>
      <Button
        type="button"
        variant="secondary"
        onClick={onRetry}
        disabled={busy}
        aria-busy={busy}
        aria-describedby={id}
        className="shrink-0"
      >
        {retryLabel}
      </Button>
    </div>
  );
}

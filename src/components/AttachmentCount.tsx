export default function AttachmentCount({ count, limit }: { count: number; limit: number }) {
  const remaining = Math.max(0, limit - count);
  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted"
    >
      <span className="rounded-full bg-subtle px-2.5 py-1 font-medium tabular-nums">
        {count} / {limit} attachments
      </span>
      <span>
        {remaining
          ? `${remaining} ${remaining === 1 ? "space" : "spaces"} available`
          : "Limit reached · Remove one to add another"}
      </span>
    </div>
  );
}

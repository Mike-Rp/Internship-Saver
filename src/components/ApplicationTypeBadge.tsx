import { APPLICATION_TYPE_LABEL, type ApplicationType } from "../lib/data";

export default function ApplicationTypeBadge({ type }: { type?: ApplicationType }) {
  if (!type) return null;
  return (
    <span className="inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-full border border-line bg-subtle px-2.5 text-xs font-medium text-muted">
      {APPLICATION_TYPE_LABEL[type]}
    </span>
  );
}

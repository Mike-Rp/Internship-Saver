import { APPLICATION_TYPE_LABEL, PLATFORM_META, SETUP_META, STATUS_META, type Application } from "./data";

// Quoting protects separators; a leading apostrophe prevents spreadsheet formulas.
export function csvCell(value: string | number | undefined) {
  let text = String(value ?? "");
  if (/^[\s\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u206f]*[=+\-@]/.test(text))
    text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function applicationsCsv(apps: readonly Application[]) {
  const columns = [
    "Company",
    "Role",
    "Status",
    "Setup",
    "Location",
    "Platform",
    "Date applied",
    "Contact email",
    "Link",
    "Progress",
    "Follow-up",
    "Notes",
    "Rejection reason",
    "Email confirmation received",
    "Code assessment",
    "Application type",
  ];
  const rows = apps.map((app) => [
    app.company,
    app.role,
    STATUS_META[app.status].label,
    SETUP_META[app.setup],
    app.location,
    PLATFORM_META[app.platform].label,
    app.dateApplied,
    app.contactEmail,
    app.link,
    app.progress,
    app.followUp,
    app.notes,
    app.rejectionReason,
    app.timeline.emailConfirmation,
    app.timeline.codeAssessment,
    app.applicationType ? APPLICATION_TYPE_LABEL[app.applicationType] : undefined,
  ]);
  return "\uFEFF" + [columns, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
}

export function downloadApplications(apps: readonly Application[]) {
  const url = URL.createObjectURL(
    new Blob([applicationsCsv(apps)], { type: "text/csv;charset=utf-8" }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "internships.csv";
  try {
    document.body.appendChild(anchor);
    anchor.click();
  } finally {
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

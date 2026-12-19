import { calendarDay, parseCalendarDate } from "./calendar";

export type Status =
  | "saved"
  | "applied"
  | "emailConfirmation"
  | "codeAssessment"
  | "interview"
  | "offer"
  | "rejected"
  | "noreply";
export type Platform = "jobstreet" | "linkedin" | "facebook" | "email" | "other";
export type Setup = "onsite" | "remote" | "hybrid";
export type ApplicationType = "internship" | "job";
export const APPLICATION_TYPE_LABEL: Record<ApplicationType, string> = {
  internship: "Internship",
  job: "Job",
};
export type TimelineEvent = Status;

export interface Application {
  id: string;
  company: string;
  role: string;
  applicationType?: ApplicationType;
  setup: Setup;
  location: string;
  platform: Platform;
  contactEmail?: string;
  link?: string;
  dateApplied: string; // ISO date (yyyy-mm-dd)
  status: Status;
  progress: number;
  rejectionReason?: string;
  notes: string;
  images: string[];
  followUp?: string;
  timeline: Partial<Record<TimelineEvent, string>>;
}

export const STATUS_META: Record<
  Status,
  { label: string; short: string; pill: string; dot: string; bar: string }
> = {
  saved: {
    label: "Saved",
    short: "Saved",
    pill: "bg-neutral-500/10 text-neutral-700 dark:text-neutral-300",
    dot: "bg-neutral-400",
    bar: "bg-neutral-400",
  },
  applied: {
    label: "Applied",
    short: "Applied",
    pill: "bg-blue-500/10 text-blue-700 dark:text-blue-300",
    dot: "bg-blue-500",
    bar: "bg-blue-500",
  },
  emailConfirmation: {
    label: "Email confirmation received",
    short: "Email confirmed",
    pill: "bg-neutral-500/10 text-neutral-700 dark:text-neutral-300",
    dot: "bg-neutral-500",
    bar: "bg-neutral-500",
  },
  codeAssessment: {
    label: "Code assessment",
    short: "Assessment",
    pill: "bg-accent-soft text-[#B94A22] dark:text-[#F4936F]",
    dot: "bg-accent",
    bar: "bg-accent",
  },
  interview: {
    label: "Interviewing",
    short: "Interview",
    pill: "bg-accent-soft text-[#B94A22] dark:text-[#F4936F]",
    dot: "bg-accent",
    bar: "bg-accent",
  },
  offer: {
    label: "Offer",
    short: "Offer",
    pill: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
    dot: "bg-emerald-500",
    bar: "bg-emerald-500",
  },
  rejected: {
    label: "Rejected",
    short: "Rejected",
    pill: "bg-red-500/10 text-red-700 dark:text-red-300",
    dot: "bg-red-500",
    bar: "bg-red-500",
  },
  noreply: {
    label: "No reply",
    short: "No reply",
    pill: "bg-neutral-500/8 text-muted",
    dot: "bg-neutral-300 dark:bg-neutral-600",
    bar: "bg-neutral-300 dark:bg-neutral-600",
  },
};

export const STATUS_FLOW: Status[] = [
  "saved",
  "applied",
  "emailConfirmation",
  "codeAssessment",
  "interview",
  "offer",
];
export const STAGES: Status[] = [...STATUS_FLOW, "rejected", "noreply"];
export const DEFAULT_PROGRESS: Record<Status, number> = {
  saved: 10,
  applied: 30,
  emailConfirmation: 40,
  codeAssessment: 50,
  noreply: 30,
  interview: 60,
  offer: 100,
  rejected: 100,
};

/** Moving backward resets later status stages. Intermediate stages may be skipped. */
export function timelineForStatus(
  timeline: Application["timeline"],
  status: Status,
  date?: string,
): Application["timeline"] {
  const next = { ...timeline };
  const index = STATUS_FLOW.indexOf(status === "noreply" ? "applied" : status);
  if (index >= 0) {
    for (const stage of STATUS_FLOW.slice(index + 1)) delete next[stage];
    delete next.rejected;
  }
  if (status !== "noreply") delete next.noreply;
  if (date) next[status] ??= date;
  return next;
}

export const PLATFORM_META: Record<Platform, { label: string }> = {
  jobstreet: { label: "JobStreet" },
  linkedin: { label: "LinkedIn" },
  facebook: { label: "Facebook" },
  email: { label: "Email" },
  other: { label: "Other" },
};

export const SETUP_META: Record<Setup, string> = {
  onsite: "On-site",
  remote: "Remote",
  hybrid: "Hybrid",
};

export function isoDaysAgo(days: number) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function todayIso() {
  return isoDaysAgo(0);
}

export function applicationDateLabel(status: Status) {
  return status === "saved" ? "Saved" : "Applied";
}

/** dateApplied is a calendar date, so compare it without converting it to UTC. */
export function monthlyApplicationCount(apps: readonly Application[], now = new Date()) {
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  return apps.filter(
    (app) =>
      app.status !== "saved" &&
      parseCalendarDate(app.dateApplied) &&
      app.dateApplied.slice(0, 7) === month,
  ).length;
}

export function daysSince(iso: string) {
  const date = parseCalendarDate(iso);
  return date ? calendarDay(new Date()) - calendarDay(date) : 0;
}

export function formatDate(
  iso?: string,
  opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" },
) {
  const date = parseCalendarDate(iso);
  return date ? date.toLocaleDateString("en-US", opts) : "—";
}

export function relativeDays(iso: string) {
  if (!parseCalendarDate(iso)) return "—";
  const n = daysSince(iso);
  if (n < 0) return `In ${-n} ${n === -1 ? "day" : "days"}`;
  if (n === 0) return "Today";
  if (n === 1) return "Yesterday";
  return `${n} days ago`;
}

/** Renders a neutral, screenshot-like placeholder as an inline SVG data URL. */
export function mockShot(
  kind: "post" | "email" | "chat" | "offer",
  title: string,
  subtitle: string,
) {
  const lines = (y: number, widths: number[]) =>
    widths
      .map(
        (w, i) => `<rect x="48" y="${y + i * 26}" width="${w}" height="10" rx="5" fill="#D9D5CF"/>`,
      )
      .join("");
  let body = "";
  if (kind === "post") {
    body = `
      <rect x="48" y="150" width="64" height="64" rx="16" fill="#E8693F" opacity="0.9"/>
      <text x="132" y="178" font-family="Inter,Arial" font-size="26" font-weight="700" fill="#141414">${title}</text>
      <text x="132" y="206" font-family="Inter,Arial" font-size="17" fill="#6B6B6B">${subtitle}</text>
      <rect x="48" y="240" width="120" height="30" rx="15" fill="#F1EEE9"/>
      <rect x="178" y="240" width="96" height="30" rx="15" fill="#F1EEE9"/>
      ${lines(300, [600, 560, 640, 420, 580, 300])}
      <rect x="48" y="476" width="170" height="44" rx="12" fill="#141414"/>
      <text x="133" y="504" text-anchor="middle" font-family="Inter,Arial" font-size="16" font-weight="600" fill="#fff">Apply now</text>`;
  } else if (kind === "email") {
    body = `
      <circle cx="80" cy="176" r="28" fill="#F1EEE9"/>
      <text x="124" y="170" font-family="Inter,Arial" font-size="18" font-weight="700" fill="#141414">${title}</text>
      <text x="124" y="196" font-family="Inter,Arial" font-size="15" fill="#6B6B6B">${subtitle}</text>
      <text x="48" y="262" font-family="Inter,Arial" font-size="22" font-weight="700" fill="#141414">Re: Internship application</text>
      ${lines(296, [620, 580, 640, 360])}
      ${lines(420, [600, 520, 240])}`;
  } else if (kind === "offer") {
    body = `
      <rect x="48" y="150" width="190" height="34" rx="17" fill="#10B981" opacity="0.15"/>
      <text x="143" y="173" text-anchor="middle" font-family="Inter,Arial" font-size="15" font-weight="600" fill="#047857">Offer letter</text>
      <text x="48" y="236" font-family="Inter,Arial" font-size="28" font-weight="700" fill="#141414">${title}</text>
      <text x="48" y="266" font-family="Inter,Arial" font-size="17" fill="#6B6B6B">${subtitle}</text>
      ${lines(310, [620, 600, 560, 640, 300])}
      <rect x="48" y="470" width="200" height="2" fill="#141414"/>
      <text x="48" y="500" font-family="Inter,Arial" font-size="14" fill="#6B6B6B">Signature</text>`;
  } else {
    body = `
      <rect x="48" y="150" width="400" height="76" rx="22" fill="#F1EEE9"/>
      ${lines(178, [300]).replace('x="48"', 'x="72"')}
      <text x="72" y="210" font-family="Inter,Arial" font-size="15" fill="#6B6B6B">${subtitle}</text>
      <rect x="252" y="250" width="500" height="96" rx="22" fill="#E8693F"/>
      <text x="280" y="290" font-family="Inter,Arial" font-size="17" fill="#fff">Hi! Is the ${title} role still open?</text>
      <text x="280" y="320" font-family="Inter,Arial" font-size="17" fill="#fff">I'd love to send my portfolio.</text>
      <rect x="48" y="372" width="440" height="76" rx="22" fill="#F1EEE9"/>
      ${lines(400, [360]).replace('x="48"', 'x="72"')}`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="560" viewBox="0 0 800 560">
    <rect width="800" height="560" fill="#FAF9F7"/>
    <rect x="0" y="0" width="800" height="96" fill="#FFFFFF"/>
    <rect x="0" y="95" width="800" height="1" fill="#E8E5E0"/>
    <circle cx="40" cy="48" r="7" fill="#E8E5E0"/><circle cx="62" cy="48" r="7" fill="#E8E5E0"/><circle cx="84" cy="48" r="7" fill="#E8E5E0"/>
    <rect x="120" y="32" width="420" height="32" rx="16" fill="#F1EEE9"/>
    ${body}
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function app(
  a: Omit<Application, "timeline"> & { timeline?: Application["timeline"] },
): Application {
  return { timeline: {}, ...a };
}

export const SEED: Application[] = [
  app({
    id: "a1",
    company: "Pixelcraft Studio",
    role: "UX/UI Intern",
    setup: "hybrid",
    location: "Makati City",
    platform: "linkedin",
    link: "https://linkedin.com/jobs/view/pixelcraft-uxui-intern",
    dateApplied: isoDaysAgo(9),
    status: "interview",
    progress: 65,
    notes:
      "Portfolio review with the design lead on Thursday, 2 PM. Prepare the case study on the barangay clinic booking app and bring Figma prototype link.",
    images: [
      mockShot("post", "UX/UI Intern", "Pixelcraft Studio · Makati"),
      mockShot("email", "Ria Santos", "People team, Pixelcraft"),
    ],
    followUp: isoDaysAgo(-2),
    timeline: { saved: isoDaysAgo(12), applied: isoDaysAgo(9), interview: isoDaysAgo(3) },
  }),
  app({
    id: "a2",
    company: "Brightwave Digital",
    role: "Web Developer Intern",
    setup: "onsite",
    location: "Pasig City",
    platform: "jobstreet",
    link: "https://jobstreet.com.ph/job/brightwave-web-dev-intern",
    dateApplied: isoDaysAgo(4),
    status: "applied",
    progress: 30,
    notes:
      "Stack is React + Laravel. Mentioned a 3-month internship with allowance. Sent resume and GitHub link.",
    images: [mockShot("post", "Web Developer Intern", "Brightwave Digital · Pasig")],
    timeline: { saved: isoDaysAgo(6), applied: isoDaysAgo(4) },
  }),
  app({
    id: "a3",
    company: "Kapwa Creative",
    role: "Graphic Design Intern",
    setup: "remote",
    location: "Remote · PH",
    platform: "facebook",
    link: "https://facebook.com/kapwacreative/posts/hiring",
    dateApplied: isoDaysAgo(21),
    status: "rejected",
    progress: 100,
    rejectionReason:
      "They went with someone who has more motion design experience. Suggested I reapply next batch.",
    notes: "Found the post in the Pinoy Creatives group. Sent portfolio via Messenger.",
    images: [
      mockShot("chat", "Graphic Design Intern", "Kapwa Creative"),
      mockShot("post", "Graphic Design Intern", "Kapwa Creative · Remote"),
    ],
    timeline: { applied: isoDaysAgo(21), rejected: isoDaysAgo(10) },
  }),
  app({
    id: "a4",
    company: "Northlane Tech",
    role: "Frontend Intern",
    setup: "remote",
    location: "Remote · Singapore",
    platform: "email",
    contactEmail: "careers@northlane.tech",
    dateApplied: isoDaysAgo(30),
    status: "offer",
    progress: 100,
    notes:
      "Offer received! Start date in two weeks. 6 months, fully remote, with a monthly stipend. Need to reply by Friday.",
    images: [
      mockShot("email", "Northlane Careers", "careers@northlane.tech"),
      mockShot("offer", "Frontend Intern", "Northlane Tech Pte. Ltd."),
      mockShot("post", "Frontend Intern", "Northlane Tech · Remote"),
    ],
    timeline: { applied: isoDaysAgo(30), interview: isoDaysAgo(18), offer: isoDaysAgo(2) },
  }),
  app({
    id: "a5",
    company: "Sinag Labs",
    role: "Product Design Intern",
    setup: "remote",
    location: "Remote · PH",
    platform: "linkedin",
    link: "https://linkedin.com/jobs/view/sinag-labs-product-design",
    dateApplied: isoDaysAgo(12),
    status: "applied",
    progress: 35,
    notes:
      "Applied through Easy Apply. Recruiter is Paolo M. — maybe send a short follow-up message.",
    images: [],
    timeline: { applied: isoDaysAgo(12) },
  }),
  app({
    id: "a6",
    company: "Bayanihan Pay",
    role: "QA Intern",
    setup: "hybrid",
    location: "BGC, Taguig",
    platform: "jobstreet",
    link: "https://jobstreet.com.ph/job/bayanihan-pay-qa-intern",
    dateApplied: isoDaysAgo(1),
    status: "saved",
    progress: 10,
    notes: "Deadline end of the month. Need to update resume with the testing project first.",
    images: [],
    timeline: { saved: isoDaysAgo(1) },
  }),
  app({
    id: "a7",
    company: "Lakbay Travel Co.",
    role: "Marketing Design Intern",
    setup: "hybrid",
    location: "Cebu City",
    platform: "facebook",
    link: "https://facebook.com/lakbaytravel/jobs",
    dateApplied: isoDaysAgo(6),
    status: "applied",
    progress: 30,
    notes: "Social media graphics and some light video editing. They reply via Messenger.",
    images: [mockShot("chat", "Marketing Design Intern", "Lakbay Travel Co.")],
    timeline: { applied: isoDaysAgo(6) },
  }),
  app({
    id: "a8",
    company: "Mabuhay Cloud",
    role: "Software Engineer Intern",
    setup: "remote",
    location: "Remote · PH",
    platform: "linkedin",
    link: "https://linkedin.com/jobs/view/mabuhay-cloud-swe-intern",
    dateApplied: isoDaysAgo(15),
    status: "interview",
    progress: 55,
    notes: "Technical interview passed. Final round with the engineering manager next week.",
    images: [mockShot("email", "Mabuhay Cloud Talent", "talent@mabuhay.cloud")],
    followUp: isoDaysAgo(-5),
    timeline: { applied: isoDaysAgo(15), interview: isoDaysAgo(7) },
  }),
  app({
    id: "a9",
    company: "Tala Analytics",
    role: "Data Analyst Intern",
    setup: "onsite",
    location: "Quezon City",
    platform: "email",
    contactEmail: "hello@tala-analytics.ph",
    dateApplied: isoDaysAgo(26),
    status: "noreply",
    progress: 30,
    notes: "Emailed CV and a sample dashboard. No response yet.",
    images: [],
    timeline: { applied: isoDaysAgo(26) },
  }),
  app({
    id: "a10",
    company: "Halo-Halo Media",
    role: "Motion Graphics Intern",
    setup: "onsite",
    location: "Mandaluyong City",
    platform: "other",
    link: "https://halohalomedia.ph/careers",
    dateApplied: isoDaysAgo(2),
    status: "saved",
    progress: 5,
    notes: "Found on their careers page. Need a short reel first.",
    images: [],
    timeline: { saved: isoDaysAgo(2) },
  }),
  app({
    id: "a11",
    company: "Kalye Studio",
    role: "UX Research Intern",
    setup: "hybrid",
    location: "Manila",
    platform: "jobstreet",
    link: "https://jobstreet.com.ph/job/kalye-studio-ux-research",
    dateApplied: isoDaysAgo(33),
    status: "rejected",
    progress: 100,
    rejectionReason: "Position was filled internally.",
    notes: "Had one screening call. Nice team — keep in touch with Bea for future openings.",
    images: [],
    timeline: { applied: isoDaysAgo(33), interview: isoDaysAgo(25), rejected: isoDaysAgo(19) },
  }),
  app({
    id: "a12",
    company: "Dagat Systems",
    role: "Web Developer Intern",
    setup: "remote",
    location: "Remote · PH",
    platform: "linkedin",
    link: "https://linkedin.com/jobs/view/dagat-systems-web-intern",
    dateApplied: isoDaysAgo(2),
    status: "applied",
    progress: 30,
    notes: "Small startup, Next.js + Supabase. Applied with cover letter.",
    images: [],
    timeline: { applied: isoDaysAgo(2) },
  }),
];

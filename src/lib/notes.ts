import { isoDaysAgo, mockShot, type Platform } from "./data";
import { normalizeHttpUrl } from "./urls";
import { calendarDay, parseCalendarDate } from "./calendar";

export type NotePlatform = Platform | "website";
export type NoteStatus = "toapply" | "applied";

export interface NoteLink {
  id: string;
  url: string;
  label?: string;
}

export interface Note {
  id: string;
  title: string;
  platform: NotePlatform;
  company?: string;
  position?: string;
  body: string;
  links: NoteLink[];
  images: string[];
  deadline?: string;
  reminder: boolean;
  status: NoteStatus;
  pinned: boolean;
  createdAt: number;
}

export const NOTE_PLATFORM_LABEL: Record<NotePlatform, string> = {
  jobstreet: "JobStreet",
  linkedin: "LinkedIn",
  facebook: "Facebook",
  email: "Email",
  website: "Company website",
  other: "Other",
};
export const NOTE_PLATFORMS: NotePlatform[] = [
  "jobstreet",
  "linkedin",
  "facebook",
  "email",
  "website",
  "other",
];

export const uid = () => Math.random().toString(36).slice(2, 10);

export function isUrl(s: string) {
  return Boolean(normalizeUrl(s));
}

export function normalizeUrl(s: string) {
  const t = s.trim();
  // Notes also support email contacts; job-post fields accept HTTP(S) only.
  if (/^mailto:[^\s@]+@[^\s@]+$/i.test(t) && !/[\u0000-\u001f\u007f]/.test(t)) return t;
  return normalizeHttpUrl(t) ?? "";
}

const KNOWN: { domains: string[]; site: string; platform: NotePlatform }[] = [
  {
    domains: [
      "jobstreet.com",
      "jobstreet.com.ph",
      "jobstreet.com.sg",
      "jobstreet.co.id",
      "jobstreet.com.my",
    ],
    site: "JobStreet",
    platform: "jobstreet",
  },
  { domains: ["linkedin.com"], site: "LinkedIn", platform: "linkedin" },
  { domains: ["facebook.com", "fb.com"], site: "Facebook", platform: "facebook" },
];

const titleCase = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());

/** Dummy link preview: derives a site, domain, and readable title from the URL alone. */
export function previewFor(raw: string) {
  const url = normalizeUrl(raw);
  if (/^mailto:/i.test(url)) {
    const email = url.replace(/^mailto:/i, "").split("?")[0];
    return {
      url,
      domain: email,
      title: `Email ${email.split("@")[1] ?? ""}`.trim(),
      site: "Email",
      platform: "email" as NotePlatform,
    };
  }
  let host = url;
  let path = "";
  try {
    const u = new URL(url);
    host = u.hostname.replace(/^www\./, "");
    path = u.pathname;
  } catch {
    /* keep raw */
  }
  const known = KNOWN.find((entry) =>
    entry.domains.some((domain) => host === domain || host.endsWith(`.${domain}`)),
  );
  const slug = path.split("/").filter(Boolean).pop() ?? "";
  let decodedSlug = slug;
  try {
    decodedSlug = decodeURIComponent(slug);
  } catch {
    // A pasted URL can contain malformed percent escapes.
  }
  const words = titleCase(
    decodedSlug
      .replace(/[-_]+/g, " ")
      .replace(/\b\d{4,}\b/g, "")
      .trim(),
  );
  const site = known?.site ?? titleCase(host.split(".")[0].replace(/-/g, " "));
  const title = words ? `${words} · ${site}` : `${site}`;
  return {
    url,
    domain: host,
    title,
    site,
    platform: (known?.platform ?? "website") as NotePlatform,
  };
}

export function deadlineInfo(iso?: string) {
  const d = parseCalendarDate(iso);
  if (!d) return null;
  const now = new Date();
  now.setHours(12, 0, 0, 0);
  const days = calendarDay(d) - calendarDay(now);
  const label = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return {
    days,
    label,
    soon: days >= 0 && days <= 3,
    past: days < 0,
    relative:
      days < 0
        ? `${-days}d overdue`
        : days === 0
          ? "Today"
          : days === 1
            ? "Tomorrow"
            : `In ${days} days`,
  };
}

const link = (url: string, label?: string): NoteLink => ({ id: uid(), url, label });
const ago = (d: number) => Date.now() - d * 86400000;

export const SEED_NOTES: Note[] = [
  {
    id: "nt1",
    title: "Web Dev Intern at Brightwave Digital",
    platform: "jobstreet",
    company: "Brightwave Digital",
    position: "Web Developer Intern",
    body: "They want a GitHub link and a short cover letter. Mention the Laravel capstone and the barangay booking system. Allowance + possible absorption after.",
    links: [
      link("https://jobstreet.com.ph/job/brightwave-web-developer-intern-8812345", "Job post"),
    ],
    images: [mockShot("post", "Web Developer Intern", "Brightwave Digital · Pasig")],
    deadline: isoDaysAgo(-2),
    reminder: true,
    status: "toapply",
    pinned: true,
    createdAt: ago(3),
  },
  {
    id: "nt2",
    title: "Facebook group: Laguna IT internships",
    platform: "facebook",
    body: "The group posts new openings every week. Two look promising: a Calamba dev shop looking for React interns, and an IT support role in Sta. Rosa. Message the admins first.",
    links: [
      link("https://facebook.com/groups/laguna-it-internships", "Group"),
      link(
        "https://facebook.com/groups/laguna-it-internships/posts/react-intern-calamba",
        "Calamba post",
      ),
    ],
    images: [
      mockShot("chat", "React Intern", "Laguna IT Internships"),
      mockShot("post", "IT Support Intern", "Sta. Rosa · Laguna"),
    ],
    reminder: false,
    status: "toapply",
    pinned: true,
    createdAt: ago(5),
  },
  {
    id: "nt3",
    title: "Email HR at Northlane Tech",
    platform: "email",
    company: "Northlane Tech",
    position: "Frontend Intern",
    body: 'Send portfolio + resume. Address it to Ms. Tan. Subject: "Frontend Internship – Mikha Reyes". Attach the case study PDF, not just the link.',
    links: [link("mailto:hr@northlane.tech", "HR inbox"), link("https://northlane.tech/careers")],
    images: [mockShot("email", "Northlane Careers", "hr@northlane.tech")],
    reminder: false,
    status: "applied",
    pinned: false,
    createdAt: ago(31),
  },
  {
    id: "nt4",
    title: "Product Design Intern at Alon Health",
    platform: "linkedin",
    company: "Alon Health",
    position: "Product Design Intern",
    body: "Healthtech startup, hybrid in Ortigas. Portfolio must include at least one mobile case study. Recruiter: Jamie Cruz.",
    links: [
      link("https://linkedin.com/jobs/view/product-design-intern-alon-health"),
      link("https://alonhealth.ph/about", "About the team"),
      link("https://alonhealth.ph/careers"),
    ],
    images: [mockShot("post", "Product Design Intern", "Alon Health · Ortigas")],
    deadline: isoDaysAgo(-6),
    reminder: true,
    status: "toapply",
    pinned: false,
    createdAt: ago(1),
  },
  {
    id: "nt5",
    title: "Lumen Ventures careers page",
    platform: "website",
    company: "Lumen Ventures",
    body: "Their summer internship batch opens soon. Check the Early Talent page every Monday.",
    links: [link("https://lumenventures.ph/careers/early-talent")],
    images: [],
    reminder: false,
    status: "toapply",
    pinned: false,
    createdAt: ago(8),
  },
  {
    id: "nt6",
    title: "Graphic Design Intern at Pulso Studio",
    platform: "other",
    company: "Pulso Studio",
    position: "Graphic Design Intern",
    body: "Saw this on their Instagram story. DM-only applications. Prepare 5 best poster designs and the brand guide project.",
    links: [link("https://instagram.com/pulsostudio.ph", "Instagram")],
    images: [
      mockShot("chat", "Graphic Design Intern", "Pulso Studio"),
      mockShot("post", "Graphic Design Intern", "Pulso Studio · Quezon City"),
      mockShot("email", "Pulso Studio", "hello@pulso.studio"),
      mockShot("offer", "Design brief", "Pulso Studio"),
      mockShot("post", "Portfolio tips", "Pulso Studio"),
    ],
    reminder: false,
    status: "toapply",
    pinned: false,
    createdAt: ago(2),
  },
  {
    id: "nt7",
    title: "Remote QA Intern at Bahay Digital",
    platform: "jobstreet",
    company: "Bahay Digital",
    position: "QA Intern",
    body: "Fully remote, 3 months. Requires a laptop and stable internet. Quick apply only.",
    links: [link("https://jobstreet.com.ph/job/remote-qa-intern-bahay-digital")],
    images: [],
    reminder: false,
    status: "toapply",
    pinned: false,
    createdAt: ago(4),
  },
  {
    id: "nt8",
    title: "Ask Prof. Dizon about partner companies",
    platform: "other",
    body: "She mentioned the college has an MOA with three companies in Ortigas. Ask after class on Thursday and get the OJT coordinator’s email.",
    links: [],
    images: [],
    reminder: false,
    status: "toapply",
    pinned: false,
    createdAt: ago(6),
  },
];

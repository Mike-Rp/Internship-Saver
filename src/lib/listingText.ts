import { normalizeHttpUrl } from "./urls";
import type { ApplicationType } from "./data";

export type ListingHints = Partial<
  Record<"title" | "organization" | "location" | "url" | "details", string>
> & { type?: ApplicationType };

// An external-link icon often becomes punctuation after the employer's name.
const employer =
  /^(.+\b(?:inc|corp|corporation|llc|ltd|technologies|solutions|studio|company)\.?)(?:\s+[^\p{L}\p{N}]+)?$/iu;
const workSetup = /^(?:work[ -]from[ -]home|wfh|remote|hybrid|on[ -]?site)\b/i;

// Unlabelled job boards often place the employer between the role and location.
function headerEmployer(lines: string[], title: string, location: string) {
  const i = lines.findIndex((line) => line.includes(title));
  if (i < 0 || i > 4 || !lines[i + 2]?.includes(location)) return;
  const raw = lines[i + 1];
  const name = raw
    .replace(/\s+[^\p{L}\p{N}]+$/u, "")
    .replace(/\b(Inc|Corp|Ltd)\.\s*[\p{L}\p{N}\p{S}\p{P}]{1,2}$/iu, "$1.")
    .trim();
  if (
    name.length > 80 ||
    !/\p{L}{2}/u.test(name) ||
    /https?:|www\.|[@$₱]|\b(?:apply|hiring|salary|php|usd|full.time|part.time|contract|benefits|job details|remote|hybrid|posted|applicants|work from home)\b/i.test(
      name,
    )
  )
    return;
  return { raw, name };
}

export function listingHints(text: string): ListingHints {
  const lines = text
    .split(/\r?\n/)
    .map((s) =>
      s
        .trim()
        .replace(/^[•|©®]+\s*/, "")
        .replace(/\bUX\/Ul\b/g, "UX/UI"),
    )
    .filter(Boolean);
  const result: ListingHints = {};
  const remaining: string[] = [];
  const role =
    /\b(intern(?:ship)?|engineer|analyst|designer|developer|specialist|assistant|associate|manager|tester|coordinator|architect|accountant|writer|programmer)\b/i;
  for (const line of lines) {
    const label = line.match(/^(?:job title|position|role|title)\s*[:–-]\s*(.+)/i);
    const company = line.match(/^(?:company|organization|employer)\s*[:–-]\s*(.+)/i);
    const place = line.match(/^(?:location|work location|based in)\s*[:–-]\s*(.+)/i);
    const link = line.match(/(?:https?:\/\/|www\.)[^\s<>]+/i)?.[0]?.replace(/[.,;)]+$/, "");
    if (label) result.title = label[1];
    else if (company) result.organization = company[1].match(employer)?.[1] ?? company[1];
    else if (place) result.location = place[1];
    else if (link && !result.url) result.url = normalizeHttpUrl(link) ?? undefined;
    else if (line.length <= 90 && (workSetup.test(line) || /,\s*(philippines|ph)\b/i.test(line))) {
      if (!result.location) result.location = line;
      else if (result.location.toLowerCase() !== line.toLowerCase()) remaining.push(line);
    } else remaining.push(line);
  }
  if (!result.title) {
    const i = remaining.findIndex((line) => line.length <= 90 && role.test(line));
    if (i >= 0) {
      const [title, company] = remaining.splice(i, 1)[0].split(/\s+(?:at|@)\s+/i);
      result.title = title.replace(/^(?:we.re hiring|hiring)[:! -]+/i, "");
      if (company) result.organization ??= company;
    }
  }
  if (!result.organization && result.title && result.location) {
    const candidate = headerEmployer(lines, result.title, result.location);
    if (candidate && remaining.includes(candidate.raw)) {
      result.organization = candidate.name;
      remaining.splice(remaining.indexOf(candidate.raw), 1);
    }
  }
  if (!result.organization) {
    const i = remaining.findIndex((line) => line.length <= 80 && employer.test(line));
    if (i >= 0) result.organization = remaining.splice(i, 1)[0].match(employer)?.[1];
  }
  if (/\binterns?(?:ship)?\b/i.test(result.title ?? text)) result.type = "internship";
  else if (/\b(full.time|part.time|permanent|contract)\b/i.test(text)) result.type = "job";
  const details = remaining
    .join("\n")
    .replace(/^(details|description|job description)\s*:\s*/i, "")
    .trim();
  if (details) result.details = details;
  return result;
}

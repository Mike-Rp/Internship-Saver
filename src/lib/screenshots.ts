export const SCREENSHOT_TYPES: readonly string[] = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
];
export const SCREENSHOT_ACCEPT = SCREENSHOT_TYPES.join(",");
export const MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024;
export const SCREENSHOT_HINT = "PNG, JPG, WebP, or GIF. Up to 5 MB per image.";

/** Reject unsupported files before any object URLs or uploads are allocated. */
export function validateScreenshots(files: File[]) {
  const accepted: File[] = [];
  const rejected: string[] = [];
  for (const file of files) {
    const name = file.name || "Pasted image";
    if (!SCREENSHOT_TYPES.includes(file.type)) {
      rejected.push(`Skipped ${name}: unsupported file type. Use PNG, JPG, WebP, or GIF.`);
    } else if (file.size > MAX_SCREENSHOT_BYTES) {
      rejected.push(`Skipped ${name}: larger than 5 MB. Choose a smaller image.`);
    } else accepted.push(file);
  }
  const error = rejected.length
    ? rejected.slice(0, 2).join(" ") +
      (rejected.length > 2 ? ` ${rejected.length - 2} more files were skipped.` : "")
    : "";
  return { accepted, error };
}

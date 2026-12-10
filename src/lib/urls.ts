/** Parse job links with the browser's URL rules, accepting only HTTP and HTTPS. */
export function normalizeMailto(raw: string): string | null {
  const value = raw.trim();
  if (!/^mailto:/i.test(value) || /[\u0000-\u0020\u007f]/.test(value)) return null;
  try {
    const url = new URL(value);
    const address = decodeURIComponent(url.pathname);
    if (url.hash || !/^[^\s@,;<>/?#]+@[^\s@,;<>/?#]+\.[^\s@,;<>/?#]+$/.test(address)) return null;
    for (const [key, entry] of url.searchParams) {
      if (key.toLowerCase() !== "body" && /[\r\n]/.test(entry)) return null;
    }
    return url.href;
  } catch {
    return null;
  }
}

export function normalizeHttpUrl(raw: string): string | null {
  const value = raw.trim();
  if (!value || /[\u0000-\u0020\u007f\\]/.test(value)) return null;
  const explicitHttp = /^https?:\/\//i.test(value);
  const scheme = /^[a-z][a-z\d+.-]*:/i.test(value);
  // A bare hostname with a numeric port also resembles a scheme (example.com:8443).
  const hostWithPort = /^[^/?#@:]+:\d+(?:[/?#]|$)/.test(value);
  if (scheme && !explicitHttp && !hostWithPort) return null;
  if (value.startsWith("//")) return null;
  try {
    const url = new URL(explicitHttp ? value : `https://${value}`);
    if (
      !["http:", "https:"].includes(url.protocol) ||
      !url.hostname ||
      url.username ||
      url.password
    )
      return null;
    // Keep ordinary text and scheme-like inputs from becoming accidental links.
    if (
      !explicitHttp &&
      !url.hostname.includes(".") &&
      url.hostname !== "localhost" &&
      !url.hostname.startsWith("[")
    )
      return null;
    return url.href;
  } catch {
    return null;
  }
}

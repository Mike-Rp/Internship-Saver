import { describe, expect, it } from "vitest";
import { isUrl, normalizeUrl } from "./notes";
import { normalizeHttpUrl, normalizeMailto } from "./urls";
describe("email contact links", () => {
  it.each([
    "mailto:hr%ZZ@example.com",
    "mailto:hr%40example.com%2Cother%40example.com",
    "mailto:hr@example.com?SUBJECT=Hello%0D%0ABcc%3Aother%40example.com",
    "mailto:hr@example.com?subject=Safe&subject=Unsafe%0Aheader",
    "mailto:hr@example.com?cc=other%40example.com%0AInjected",
  ])("rejects encoded recipient and header injection: %s", (value) => {
    expect(normalizeMailto(value)).toBeNull();
  });
  it("accepts encoded addresses and legitimate mail headers", () => {
    expect(normalizeMailto("MAILTO:hr@example.com?subject=Internship&body=Hello%0Athere")).toBe(
      "mailto:hr@example.com?subject=Internship&body=Hello%0Athere",
    );
  });
  it.each([
    "mailto:hr@example.com%0ABcc:other@example.com",
    "mailto:hr@example.com?subject=Hi%0ABcc:other@example.com",
    "mailto:not-an-email",
    "mailto:hr@example.com#fragment",
  ])("rejects malformed email contact %s", (url) => {
    expect(normalizeMailto(url)).toBeNull();
    expect(isUrl(url)).toBe(false);
  });
});

describe("HTTP job links", () => {
  it.each([
    "//example.com/jobs",
    "https://user@example.com/jobs",
    "https://user%40company:secret@example.com/jobs",
    "https://example.com\\@evil.example/jobs",
    "https://example.com/\u0000jobs",
    "https://example.com/\u007fjobs",
    "https://example.com/jo\tbs",
  ])("rejects ambiguous authority and embedded controls: %s", (value) => {
    expect(normalizeHttpUrl(value)).toBeNull();
  });
  it.each([
    "https://jobs.example.com?search=web&location=PH",
    "https://jobs.example.com#internships",
    "https://jobs.example.com:8443/careers?role=intern#apply",
    "http://jobs.example.com:8080/job?id=42&source=email#details",
    "https://example.com/jobs/software%20intern?redirect=%2Fcareers%3Fid%3D1#apply%20now",
    "https://example.com/?next=javascript%3Aalert%281%29",
    "https://例え.テスト/求人?職種=intern#応募",
    "http://localhost:3000/jobs?search=intern#apply",
    "http://[::1]:8080/jobs?search=intern#apply",
    "HTTPS://EXAMPLE.COM/Careers?Role=Intern#Apply",
  ])("accepts browser-valid HTTP(S) syntax: %s", (value) => {
    expect(normalizeHttpUrl(value)).toBe(new URL(value).href);
    expect(isUrl(value)).toBe(true);
  });

  it.each([
    "example.com?search=intern#apply",
    "jobs.example.com:8443/careers?role=intern#apply",
    "localhost:3000/jobs?role=intern",
    "example.com/jobs/intern%20developer?source=mail%26social",
  ])("retains HTTPS convenience for bare hostnames: %s", (value) => {
    expect(normalizeHttpUrl(value)).toBe(new URL(`https://${value}`).href);
  });

  it.each([
    "javascript:alert(1)",
    "JAVASCRIPT:alert(1)",
    "java\nscript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "vbscript:msgbox(1)",
    "file:///C:/secret.txt",
    "blob:https://example.com/id",
    "ftp://example.com/jobs",
    "mailto:hr@example.com",
    "javascript:123",
    "javascript:alert(1)@example.com",
    "https://",
    "https://example.com:65536/jobs",
    "https://example.com:notaport/jobs",
    "http:/example.com",
    "https:\\example.com",
    "https://exa mple.com/jobs",
    "/careers",
    "just some text",
    "",
    "https://user:password@example.com/jobs",
  ])("rejects unsafe schemes or malformed job links: %s", (value) => {
    expect(normalizeHttpUrl(value)).toBeNull();
  });

  it("trims pasted links and preserves query, fragment and encoded data", () => {
    const value = "https://example.com:8443/jobs?q=React%20Native&redirect=%2Fapply#step%202";
    expect(normalizeHttpUrl(`  ${value}\n`)).toBe(value);
  });

  it("preserves note email contacts while keeping unsafe note schemes invalid", () => {
    expect(isUrl("mailto:hr@example.com")).toBe(true);
    expect(normalizeUrl("mailto:hr@example.com")).toBe("mailto:hr@example.com");
    expect(isUrl("javascript:alert(1)")).toBe(false);
    expect(normalizeUrl("javascript:alert(1)")).toBe("");
  });
});

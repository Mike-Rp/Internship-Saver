import { describe, expect, it } from "vitest";
import { MAX_SCREENSHOT_BYTES, SCREENSHOT_ACCEPT, validateScreenshots } from "./screenshots";

describe("screenshot validation", () => {
  it("accepts each format supported by private screenshot storage", () => {
    const files = ["image/png", "image/jpeg", "image/webp", "image/gif"].map(
      (type) => new File(["image"], `shot.${type.split("/")[1]}`, { type }),
    );
    expect(validateScreenshots(files)).toEqual({ accepted: files, error: "" });
    expect(SCREENSHOT_ACCEPT).not.toContain("image/*");
  });

  it("accepts an image at exactly 5 MB but rejects one byte over", () => {
    const atLimit = new File([new Uint8Array(MAX_SCREENSHOT_BYTES)], "at-limit.png", {
      type: "image/png",
    });
    const overLimit = new File([new Uint8Array(MAX_SCREENSHOT_BYTES + 1)], "too-big.png", {
      type: "image/png",
    });
    const result = validateScreenshots([atLimit, overLimit]);
    expect(result.accepted).toEqual([atLimit]);
    expect(result.error).toContain("too-big.png");
    expect(result.error).toContain("larger than 5 MB");
  });

  it("keeps valid images from a mixed selection and explains rejected files", () => {
    const valid = new File(["image"], "valid.png", { type: "image/png" });
    const svg = new File(["<svg/>"], "vector.svg", { type: "image/svg+xml" });
    const pdf = new File(["document"], "resume.pdf", { type: "application/pdf" });
    const result = validateScreenshots([svg, valid, pdf]);
    expect(result.accepted).toEqual([valid]);
    expect(result.error).toContain("vector.svg");
    expect(result.error).toContain("resume.pdf");
    expect(result.error).toContain("PNG, JPG, WebP, or GIF");
  });

  it("rejects unrecognized MIME types instead of trusting a renamed extension", () => {
    const result = validateScreenshots([
      new File(["document"], "not-an-image.png", { type: "application/pdf" }),
      new File(["unknown"], "unknown.jpg"),
    ]);
    expect(result.accepted).toEqual([]);
    expect(result.error).toContain("unsupported file type");
  });
});

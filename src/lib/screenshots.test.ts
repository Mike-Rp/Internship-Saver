import { describe, expect, it } from "vitest";
import {
  MAX_SCREENSHOT_BYTES,
  SCREENSHOT_ACCEPT,
  selectScreenshots,
  validateScreenshots,
} from "./screenshots";

describe("screenshot validation", () => {
  it("does not allocate slots from nonfinite or fractional counts", () => {
    const files = [
      new File(["image"], "one.png", { type: "image/png" }),
      new File(["image"], "two.png", { type: "image/png" }),
    ];
    expect(selectScreenshots(files, NaN, 8).accepted).toEqual([]);
    expect(selectScreenshots(files, 0, Infinity).accepted).toEqual([]);
    expect(selectScreenshots(files, 0.1, 2.9).accepted).toHaveLength(1);
  });
  it("rejects empty image files before creating a preview", () => {
    const result = validateScreenshots([new File([], "empty.png", { type: "image/png" })]);
    expect(result.accepted).toEqual([]);
    expect(result.error).toContain("empty");
  });
  it("reserves only remaining slots after invalid files have been removed", () => {
    const first = new File(["image"], "first.png", { type: "image/png" });
    const second = new File(["image"], "second.png", { type: "image/png" });
    const invalid = new File(["document"], "document.pdf", { type: "application/pdf" });
    const result = selectScreenshots([invalid, first, second], 7, 8);
    expect(result.accepted).toEqual([first]);
    expect(result.error).toContain("document.pdf");
    expect(result.error).toContain("Skipped 1 extra image");
    expect(result.error).toContain("8 attachments");
  });

  it("selects no files when the attachment limit is already reached", () => {
    const result = selectScreenshots(
      [new File(["image"], "extra.png", { type: "image/png" })],
      12,
      12,
    );
    expect(result.accepted).toEqual([]);
    expect(result.error).toContain("12 attachments");
  });

  it("preserves existing over-limit records without accepting more images", () => {
    expect(
      selectScreenshots([new File(["image"], "extra.png", { type: "image/png" })], 12, 8).accepted,
    ).toEqual([]);
  });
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

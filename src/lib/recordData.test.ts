import { expect, it } from "vitest";
import { readApplication, readNote } from "./recordData";
it("loads malformed legacy application values without invalid enums, dates or numbers", () => {
  expect(
    readApplication("one", {
      status: "unknown",
      platform: "__proto__",
      progress: NaN,
      dateApplied: "2026-02-30",
      timeline: { interview: "bad" },
      images: ["image", null],
    }),
  ).toMatchObject({
    id: "one",
    status: "saved",
    platform: "other",
    progress: 10,
    dateApplied: "",
    timeline: {},
    images: ["image"],
  });
});
it("loads incomplete notes safely and rejects unusable stored links", () => {
  expect(
    readNote("note", {
      title: 4,
      links: [null, { id: "bad", url: "javascript:alert(1)" }, { id: "good", url: "example.com" }],
      reminder: "false",
      pinned: "false",
      createdAt: Infinity,
    }),
  ).toMatchObject({
    id: "note",
    title: "",
    links: [{ id: "good", url: "https://example.com/" }],
    reminder: false,
    pinned: false,
    createdAt: 0,
    images: [],
  });
});

import { expect, it } from "vitest";
import { normalizeProfile } from "./profile";
it("normalizes incomplete profile settings without trusting malformed numbers or lists", () => {
  expect(
    normalizeProfile(
      { id: "alice", goal: NaN, dismissed: ["one", null, "one", ""], name: " Alice " },
      "alice",
    ),
  ).toEqual({ id: "alice", goal: 20, dismissed: ["one"], name: "Alice" });
  expect(normalizeProfile({ id: "alice", goal: 500 }, "alice").goal).toBe(60);
  expect(normalizeProfile({ id: "alice", goal: 5.8 }, "alice").goal).toBe(6);
  expect(() => normalizeProfile({ id: "bob" }, "alice")).toThrow("profile");
});

it.each([null, undefined, false, "alice", [], {}, { id: "bob" }])(
  "rejects unavailable or mismatched profile payloads: %j",
  (value) => {
    expect(() => normalizeProfile(value, "alice")).toThrow("profile");
  },
);

it.each([
  [undefined, 20], ["30", 20], [Infinity, 20], [-Infinity, 20],
  [-1, 5], [5, 5], [5.5, 6], [60, 60], [61, 60],
])("normalizes persisted goal %s to %s", (goal, expected) => {
  expect(normalizeProfile({ id: "alice", goal }, "alice").goal).toBe(expected);
});

it("sanitizes profile fields without mutating the server payload", () => {
  const dismissed = Object.freeze(["one", "one", " ", 3, null, "two"]);
  const row = Object.freeze({ id: "alice", name: 12, dismissed });
  expect(normalizeProfile(row, "alice")).toEqual({
    id: "alice", name: "", goal: 20, dismissed: ["one", "two"],
  });
  expect(row.dismissed).toHaveLength(6);
});

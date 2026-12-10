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

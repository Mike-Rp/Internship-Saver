// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { downloadApplications } from "./export";
const create = URL.createObjectURL,
  revoke = URL.revokeObjectURL;
beforeEach(() => {
  vi.useFakeTimers();
  URL.createObjectURL = vi.fn(() => "blob:csv");
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  URL.createObjectURL = create;
  URL.revokeObjectURL = revoke;
});
it.each([false, true])("releases download resources even when a click fails: %s", (fails) => {
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {
    if (fails) throw new Error("blocked");
  });
  if (fails) expect(() => downloadApplications([])).toThrow("blocked");
  else downloadApplications([]);
  expect(document.querySelector("a[download]")).toBeNull();
  vi.runAllTimers();
  expect(URL.revokeObjectURL).toHaveBeenCalledExactlyOnceWith("blob:csv");
});

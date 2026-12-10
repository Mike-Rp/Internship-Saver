// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { StoreProvider, useStore } from "./store";
vi.mock("./supabase", () => ({ supabase: null, database: vi.fn() }));
let store: ReturnType<typeof useStore>;
function Probe() {
  store = useStore();
  return null;
}
beforeEach(() => {
  vi.useFakeTimers();
  window.location.hash = "#/landing";
  window.matchMedia = vi
    .fn()
    .mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
it("clears toast timers and transition state when the provider unmounts", () => {
  const existingTimers = vi.getTimerCount();
  const view = render(
    <StoreProvider>
      <Probe />
    </StoreProvider>,
  );
  act(() => {
    store.toast("One");
    store.toast("Two");
  });
  expect(vi.getTimerCount()).toBeGreaterThan(0);
  view.unmount();
  expect(vi.getTimerCount()).toBe(existingTimers);
  expect(document.documentElement.classList.contains("theme-transition")).toBe(false);
});

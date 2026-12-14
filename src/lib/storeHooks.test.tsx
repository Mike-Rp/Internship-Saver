// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useIsMobile, useMediaQuery } from "./store";

vi.mock("./supabase", () => ({ supabase: null, database: vi.fn() }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

function media(initial: boolean) {
  const listeners = new Set<() => void>();
  const query = {
    matches: initial,
    addEventListener: vi.fn((_event: string, listener: () => void) => { listeners.add(listener); }),
    removeEventListener: vi.fn((_event: string, listener: () => void) => { listeners.delete(listener); }),
  };
  return { query, listeners, emit(matches: boolean) {
    query.matches = matches;
    listeners.forEach((listener) => listener());
  } };
}

it("updates media matches, changes subscriptions, and releases listeners on unmount", () => {
  const first = media(false), second = media(true);
  vi.stubGlobal("matchMedia", vi.fn((query: string) => query === "first" ? first.query : second.query));
  const { result, rerender, unmount } = renderHook(({ query }) => useMediaQuery(query), {
    initialProps: { query: "first" },
  });
  expect(result.current).toBe(false);
  act(() => first.emit(true));
  expect(result.current).toBe(true);
  rerender({ query: "second" });
  expect(first.listeners.size).toBe(0);
  expect(second.listeners.size).toBe(1);
  act(() => first.emit(false));
  expect(result.current).toBe(true);
  act(() => second.emit(false));
  expect(result.current).toBe(false);
  unmount();
  expect(second.listeners.size).toBe(0);
});

it("uses the existing mobile breakpoint and responds to its change event", () => {
  const mobile = media(true);
  const match = vi.fn(() => mobile.query);
  vi.stubGlobal("matchMedia", match);
  const { result } = renderHook(() => useIsMobile());
  expect(match).toHaveBeenCalledWith("(max-width: 767px)");
  expect(result.current).toBe(true);
  act(() => mobile.emit(false));
  expect(result.current).toBe(false);
});

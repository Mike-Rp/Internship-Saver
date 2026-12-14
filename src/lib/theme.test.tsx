// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { StoreProvider, useStore } from "./store";

vi.mock("./supabase", () => ({ supabase: null, database: vi.fn() }));
let media: { matches: boolean; addEventListener: ReturnType<typeof vi.fn>;
  removeEventListener: ReturnType<typeof vi.fn> };
let change: () => void;
beforeEach(() => {
  localStorage.clear();
  window.location.hash = "#/landing";
  media = { matches: true,
    addEventListener: vi.fn((_event: string, listener: () => void) => { change = listener; }),
    removeEventListener: vi.fn() };
  vi.stubGlobal("matchMedia", vi.fn(() => media));
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it.each([
  ["light", "light", false], ["dark", "dark", true], ["system", "system", true],
  ["unexpected", "system", true],
] as const)("resolves saved preference %s against the device theme", (saved, pref, dark) => {
  localStorage.setItem("is-theme", saved);
  const { result } = renderHook(() => useStore(), { wrapper: StoreProvider });
  expect(result.current.themePref).toBe(pref);
  expect(result.current.isDark).toBe(dark);
  expect(document.documentElement.classList.contains("dark")).toBe(dark);
});

it("keeps theme switching usable when reading and writing storage are blocked", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
  const { result } = renderHook(() => useStore(), { wrapper: StoreProvider });
  expect(result.current.themePref).toBe("system");
  act(() => result.current.setThemePref("light"));
  expect(result.current.isDark).toBe(false);
  act(() => result.current.toggleTheme());
  expect(result.current.themePref).toBe("dark");
  expect(result.current.isDark).toBe(true);
});

it("follows device changes only in System mode and ignores unrelated storage events", () => {
  const { result } = renderHook(() => useStore(), { wrapper: StoreProvider });
  act(() => { media.matches = false; change(); });
  expect(result.current.isDark).toBe(false);
  act(() => result.current.setThemePref("light"));
  act(() => { media.matches = true; change(); });
  expect(result.current.isDark).toBe(false);
  act(() => {
    window.dispatchEvent(new StorageEvent("storage", { key: "another-key", newValue: "dark" }));
    window.dispatchEvent(new StorageEvent("storage", { key: "is-theme", newValue: "dark", storageArea: sessionStorage }));
  });
  expect(result.current.themePref).toBe("light");
  act(() => window.dispatchEvent(new StorageEvent("storage", { key: "is-theme", newValue: "invalid" })));
  expect(result.current.themePref).toBe("system");
  expect(result.current.isDark).toBe(true);
});

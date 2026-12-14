// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { StoreProvider, useStore } from "./store";

const mocks = vi.hoisted(() => ({ login: vi.fn(), register: vi.fn(), logout: vi.fn() }));
vi.mock("./supabase", () => {
  const client = { auth: {
    signInWithPassword: mocks.login, signUp: mocks.register, signOut: mocks.logout,
    onAuthStateChange: (listener: (event: string, session: null) => void) => {
      listener("INITIAL_SESSION", null);
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    },
  } };
  return { supabase: client, database: () => client };
});
beforeEach(() => {
  vi.clearAllMocks();
  mocks.login.mockResolvedValue({ error: null });
  mocks.register.mockResolvedValue({ data: { session: null }, error: null });
  mocks.logout.mockResolvedValue({ error: null });
  window.location.hash = "#/landing";
  window.scrollTo = vi.fn();
  window.matchMedia = vi.fn().mockReturnValue({ matches: false,
    addEventListener: vi.fn(), removeEventListener: vi.fn() });
});
afterEach(cleanup);

it("trims login email while preserving the exact password passed to Supabase", async () => {
  const { result } = renderHook(() => useStore(), { wrapper: StoreProvider });
  await act(async () => { await result.current.login(" student@example.com ", " password with spaces "); });
  expect(mocks.login).toHaveBeenCalledExactlyOnceWith({
    email: "student@example.com", password: " password with spaces ",
  });
});

it.each([null, { access_token: "test-session" }])(
  "normalizes invitation metadata and reports whether registration returned a session: %j",
  async (session) => {
    mocks.register.mockResolvedValueOnce({ data: { session }, error: null });
    const { result } = renderHook(() => useStore(), { wrapper: StoreProvider });
    await act(async () => {
      expect(await result.current.register(" student@example.com ", " password ", " Student ", " invite-code "))
        .toBe(Boolean(session));
    });
    expect(mocks.register).toHaveBeenCalledExactlyOnceWith({
      email: "student@example.com", password: " password ", options: {
        data: { name: "Student", access_code: "INVITE-CODE" },
        emailRedirectTo: window.location.origin,
      },
    });
  },
);

it("propagates login and registration errors without reporting authentication success", async () => {
  const error = new Error("authentication rejected");
  mocks.login.mockResolvedValueOnce({ error });
  mocks.register.mockResolvedValueOnce({ data: { session: null }, error });
  const { result } = renderHook(() => useStore(), { wrapper: StoreProvider });
  await act(async () => {
    await expect(result.current.login("student@example.com", "password")).rejects.toBe(error);
    await expect(result.current.register("student@example.com", "password", "Student", "INVITE"))
      .rejects.toBe(error);
  });
  expect(result.current.user).toBeNull();
  expect(result.current.route).toBe("landing");
});

it("announces logout failure and keeps the current route available for retry", async () => {
  mocks.logout.mockResolvedValueOnce({ error: new Error("offline") });
  const { result } = renderHook(() => useStore(), { wrapper: StoreProvider });
  await act(async () => { await result.current.logout(); });
  expect(result.current.route).toBe("landing");
  expect(result.current.toasts).toEqual([expect.objectContaining({
    tone: "danger", message: "Could not log out. Please try again.",
  })]);
  await act(async () => { await result.current.logout(); });
  expect(mocks.logout).toHaveBeenCalledTimes(2);
});

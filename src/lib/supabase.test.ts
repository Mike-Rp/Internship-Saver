import { afterEach, beforeEach, expect, it, vi } from "vitest";

const { client, createClient } = vi.hoisted(() => {
  const client = { auth: {}, storage: {} };
  return { client, createClient: vi.fn(() => client) };
});
vi.mock("@supabase/supabase-js", () => ({ createClient }));

beforeEach(() => {
  vi.resetModules();
  createClient.mockClear();
});
afterEach(() => vi.unstubAllEnvs());

it.each([
  [undefined, undefined], ["", "public-key"], ["https://example.supabase.co", ""],
  ["   ", "public-key"], ["https://example.supabase.co", " \n "],
])("fails closed when a connection value is missing or blank", async (url, key) => {
  vi.stubEnv("VITE_SUPABASE_URL", url);
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", key);
  const module = await import("./supabase");
  expect(module.supabase).toBeNull();
  expect(createClient).not.toHaveBeenCalled();
  expect(() => module.database()).toThrow("Supabase is not configured");
});

it("trims configured public values and shares one client across database calls", async () => {
  vi.stubEnv("VITE_SUPABASE_URL", " https://example.supabase.co \n");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", " public-key \n");
  const module = await import("./supabase");
  expect(createClient).toHaveBeenCalledExactlyOnceWith("https://example.supabase.co", "public-key");
  expect(module.supabase).toBe(client);
  expect(module.database()).toBe(client);
  expect(module.database()).toBe(client);
  expect(createClient).toHaveBeenCalledTimes(1);
});

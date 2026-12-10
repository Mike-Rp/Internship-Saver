// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Access, Login } from "./Auth";
const mocks = vi.hoisted(() => ({ login: vi.fn(), register: vi.fn(), rpc: vi.fn() }));
vi.mock("../lib/store", () => ({
  useStore: () => ({
    login: mocks.login,
    register: mocks.register,
    navigate: vi.fn(),
    toggleTheme: vi.fn(),
    isDark: false,
  }),
}));
vi.mock("../lib/supabase", () => ({ database: () => ({ rpc: mocks.rpc }) }));
beforeEach(() => {
  vi.clearAllMocks();
  window.matchMedia = vi
    .fn()
    .mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() });
});
afterEach(cleanup);
it("blocks repeated login submissions before rendering busy state and permits retry", async () => {
  let reject!: (reason: Error) => void;
  mocks.login
    .mockReturnValueOnce(
      new Promise((_, fail) => {
        reject = fail;
      }),
    )
    .mockResolvedValue(undefined);
  render(<Login />);
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "student@example.com" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password123" } });
  const form = screen.getByRole("button", { name: "Log in" }).closest("form")!;
  act(() => {
    fireEvent.submit(form);
    fireEvent.submit(form);
  });
  expect(mocks.login).toHaveBeenCalledTimes(1);
  await act(async () => {
    reject(new Error("offline"));
  });
  await act(async () => {
    fireEvent.submit(form);
  });
  expect(mocks.login).toHaveBeenCalledTimes(2);
});
it("deduplicates code checks and registration requests", async () => {
  let finish!: (result: unknown) => void;
  mocks.rpc.mockReturnValue(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  render(<Access />);
  fireEvent.change(screen.getByLabelText(/Access code/), { target: { value: "VALID-CODE" } });
  const check = screen.getByRole("button", { name: "Continue" }).closest("form")!;
  act(() => {
    fireEvent.submit(check);
    fireEvent.submit(check);
  });
  expect(mocks.rpc).toHaveBeenCalledTimes(1);
  await act(async () => {
    finish({ data: true, error: null });
  });
  fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Student" } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "student@example.com" } });
  fireEvent.change(screen.getByLabelText(/Password/), { target: { value: "password123" } });
  let complete!: (value: boolean) => void;
  mocks.register.mockReturnValue(
    new Promise((resolve) => {
      complete = resolve;
    }),
  );
  const create = screen.getByRole("button", { name: "Create account" }).closest("form")!;
  act(() => {
    fireEvent.submit(create);
    fireEvent.submit(create);
  });
  expect(mocks.register).toHaveBeenCalledTimes(1);
  await act(async () => {
    complete(false);
  });
  expect(screen.getByText("Check your email")).toBeTruthy();
});

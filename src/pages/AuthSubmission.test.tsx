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

it("toggles password visibility without submitting or losing the login draft", async () => {
  mocks.login.mockRejectedValueOnce(new Error("Invalid credentials"));
  render(<Login />);
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "student@example.com" } });
  const password = screen.getByLabelText("Password");
  fireEvent.change(password, { target: { value: "private-password" } });
  fireEvent.click(screen.getByRole("button", { name: "Show password" }));
  expect(password).toHaveProperty("type", "text");
  expect(mocks.login).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Hide password" }));
  expect(password).toHaveProperty("type", "password");
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Log in" })); });
  expect(screen.getByRole("alert").textContent).toContain("Invalid credentials");
  expect(password).toHaveProperty("value", "private-password");
  expect(screen.getByLabelText("Email")).toHaveProperty("value", "student@example.com");
});

it("validates registration details and preserves them when the server rejects account creation", async () => {
  mocks.rpc.mockResolvedValue({ data: true, error: null });
  mocks.register.mockRejectedValueOnce(new Error("Database error saving new user"));
  render(<Access />);
  fireEvent.change(screen.getByLabelText("Access code"), { target: { value: "INVITE" } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Continue" })); });
  const form = screen.getByRole("button", { name: "Create account" }).closest("form")!;
  fireEvent.change(screen.getByLabelText("Full name"), { target: { value: " " } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "short" } });
  fireEvent.submit(form);
  expect(screen.getByRole("alert").textContent).toContain("at least 8 characters");
  expect(mocks.register).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Student" } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "student@example.com" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password123" } });
  await act(async () => { fireEvent.submit(form); });
  expect(screen.getByRole("alert").textContent).toContain("Check your access code");
  expect(screen.getByLabelText("Full name")).toHaveProperty("value", "Student");
  expect(screen.getByLabelText("Password")).toHaveProperty("value", "password123");
  expect(screen.queryByText("Check your email")).toBeNull();
  mocks.register.mockResolvedValueOnce(false);
  await act(async () => { fireEvent.submit(form); });
  expect(screen.getByRole("status").textContent).toContain("Check your email");
  expect(screen.queryByLabelText("Password")).toBeNull();
});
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

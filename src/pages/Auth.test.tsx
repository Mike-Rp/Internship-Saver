// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Access } from "./Auth";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), register: vi.fn() }));
vi.mock("../lib/supabase", () => ({ database: () => ({ rpc: mocks.rpc }) }));
vi.mock("../lib/store", () => ({
  useStore: () => ({
    navigate: vi.fn(),
    register: mocks.register,
    isDark: false,
    toggleTheme: vi.fn(),
  }),
  useIsMobile: () => false,
}));

beforeEach(() => {
  vi.clearAllMocks();
  window.matchMedia = vi
    .fn()
    .mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() });
  render(<Access />);
});
afterEach(cleanup);

function submit(code: string) {
  fireEvent.change(screen.getByLabelText("Access code"), { target: { value: code } });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
}

describe("access code gate", () => {
  it("keeps the account form hidden for an invalid code", async () => {
    mocks.rpc.mockResolvedValue({ data: false, error: null });
    submit("DASDASDA");
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      expect.stringContaining("invalid"),
    );
    expect(screen.queryByLabelText("Full name")).toBeNull();
    expect(mocks.register).not.toHaveBeenCalled();
  });

  it("shows account fields only after Supabase accepts the normalized code", async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    submit("  invite-code  ");
    expect(await screen.findByLabelText("Full name")).toBeTruthy();
    expect(mocks.rpc).toHaveBeenCalledWith("validate_access_code", { p_code: "INVITE-CODE" });
  });

  it("blocks Continue while verification is pending", async () => {
    let resolve!: (value: object) => void;
    mocks.rpc.mockImplementation(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    submit("INVITE");
    expect(
      (screen.getByRole("button", { name: /Checking code/ }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(screen.queryByLabelText("Full name")).toBeNull();
    await act(async () => resolve({ data: false, error: null }));
  });

  it("keeps fields hidden when the check fails or the function is not installed", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "Could not find function" } });
    submit("INVITE");
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      expect.stringContaining("couldn't verify"),
    );
    expect(screen.queryByLabelText("Full name")).toBeNull();
  });

  it("invalidates verification when the user edits the accepted code", async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    submit("INVITE");
    await screen.findByLabelText("Full name");
    fireEvent.change(screen.getByLabelText("Access code"), { target: { value: "WRONG" } });
    await waitFor(() => expect(screen.queryByLabelText("Full name")).toBeNull());
    expect(screen.getByRole("button", { name: "Continue" })).toBeTruthy();
  });

  it("ignores a successful response for a code that was edited during verification", async () => {
    let resolve!: (value: object) => void;
    mocks.rpc.mockImplementation(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    submit("INVITE");
    fireEvent.change(screen.getByLabelText("Access code"), { target: { value: "WRONG" } });
    await act(async () => resolve({ data: true, error: null }));
    expect(screen.queryByLabelText("Full name")).toBeNull();
    expect(screen.getByRole("button", { name: "Continue" })).toBeTruthy();
  });
});

// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Settings from "./Settings";

const mocks = vi.hoisted(() => ({
  store: {} as Record<string, unknown>, download: vi.fn(), update: vi.fn(),
}));
vi.mock("../lib/store", () => ({ useStore: () => mocks.store, useIsMobile: () => false }));
vi.mock("../lib/export", () => ({ downloadApplications: mocks.download }));
beforeEach(() => {
  vi.clearAllMocks();
  window.matchMedia = vi.fn().mockReturnValue({
    matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn(),
  });
  mocks.store = {
    user: { name: "Student", email: "student@example.com" }, updateUser: mocks.update,
    logout: vi.fn(), toast: vi.fn(), goal: 20, setGoal: vi.fn(), apps: [], saving: false,
    themePref: "system", setThemePref: vi.fn(),
  };
});
afterEach(cleanup);

it("disables unchanged and pending profile saves", () => {
  const { rerender } = render(<Settings />);
  const save = screen.getByRole("button", { name: "Save profile" }) as HTMLButtonElement;
  expect(save.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "New name" } });
  expect(save.disabled).toBe(false);
  mocks.store.saving = true;
  rerender(<Settings />);
  expect(save.disabled).toBe(true);
  fireEvent.click(save);
  expect(mocks.update).not.toHaveBeenCalled();
});

it("rejects invalid profile fields before calling persistence", () => {
  render(<Settings />);
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: " " } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "invalid" } });
  fireEvent.click(screen.getByRole("button", { name: "Save profile" }));
  expect(screen.getByLabelText("Name").getAttribute("aria-invalid")).toBe("true");
  expect(screen.getByLabelText("Email").getAttribute("aria-invalid")).toBe("true");
  expect(mocks.update).not.toHaveBeenCalled();
});

it("preserves failed profile edits and announces only successful retries", async () => {
  mocks.update.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  render(<Settings />);
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: " New name " } });
  const save = screen.getByRole("button", { name: "Save profile" });
  await act(async () => { fireEvent.click(save); });
  expect(mocks.update).toHaveBeenCalledWith({ name: "New name", email: "student@example.com" });
  expect(screen.getByLabelText("Name")).toHaveProperty("value", " New name ");
  expect(mocks.store.toast).not.toHaveBeenCalled();
  await act(async () => { fireEvent.click(save); });
  expect(mocks.store.toast).toHaveBeenCalledExactlyOnceWith("Profile updated");
});

it.each([[5, "Decrease goal", 5], [60, "Increase goal", 60],
  [20, "Decrease goal", 15], [20, "Increase goal", 25]])(
  "keeps goal controls within bounds from %s", (goal, label, expected) => {
    mocks.store.goal = goal;
    render(<Settings />);
    fireEvent.click(screen.getByRole("button", { name: label as string }));
    expect(mocks.store.setGoal).toHaveBeenCalledExactlyOnceWith(expected);
  },
);

it("delegates appearance, export, and logout actions to their existing boundaries", () => {
  render(<Settings />);
  expect(screen.getByRole("radio", { name: "System" }).getAttribute("aria-checked")).toBe("true");
  fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
  expect(mocks.store.setThemePref).toHaveBeenCalledExactlyOnceWith("dark");
  fireEvent.click(screen.getByRole("button", { name: "Export applications" }));
  expect(mocks.download).toHaveBeenCalledExactlyOnceWith(mocks.store.apps);
  expect(mocks.store.toast).toHaveBeenCalledWith("Applications exported");
  fireEvent.click(screen.getByRole("button", { name: "Log out" }));
  expect(mocks.store.logout).toHaveBeenCalledTimes(1);
});

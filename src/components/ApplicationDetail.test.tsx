// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SEED } from "../lib/data";
import ApplicationDetail from "./ApplicationDetail";

const mocks = vi.hoisted(() => ({ store: {} as Record<string, unknown>, copy: vi.fn() }));
vi.mock("../lib/store", () => ({
  useStore: () => mocks.store, useIsMobile: () => false,
  originFrom: () => ({ x: 10, y: 20 }),
}));
const app = { ...SEED[0], id: "app", company: "Example", status: "applied" as const,
  contactEmail: "hr@example.com", followUp: "2026-12-20", images: [] };
const originalClipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");
beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: mocks.copy } });
  window.matchMedia = vi.fn().mockReturnValue({ matches: false,
    addEventListener: vi.fn(), removeEventListener: vi.fn() });
  mocks.store = { detail: { open: true, id: "app" }, apps: [app], saving: false,
    closeDetail: vi.fn(), setStatus: vi.fn(), deleteApp: vi.fn(), toast: vi.fn(),
    openForm: vi.fn(), updateApp: vi.fn() };
});
afterEach(() => {
  cleanup();
  if (originalClipboard) Object.defineProperty(navigator, "clipboard", originalClipboard);
  else Reflect.deleteProperty(navigator, "clipboard");
});

it("shows the saved classification in application details", () => {
  mocks.store.apps = [{ ...app, applicationType: "job" }];
  const view = render(<ApplicationDetail />);
  expect(screen.getByText("Job")).toBeTruthy();
  mocks.store.apps = [{ ...app, applicationType: "internship" }];
  view.rerender(<ApplicationDetail />);
  expect(screen.getByText("Internship")).toBeTruthy();
  expect(screen.queryByText("Job")).toBeNull();
});

it("handles clipboard rejection and announces a successful retry accurately", async () => {
  mocks.copy.mockRejectedValueOnce(new Error("permission denied")).mockResolvedValueOnce(undefined);
  render(<ApplicationDetail />);
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Copy" })); });
  expect(mocks.store.toast).toHaveBeenLastCalledWith(expect.stringContaining("Could not copy"), "danger");
  expect(mocks.store.toast).not.toHaveBeenCalledWith("Email copied");
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Copy" })); });
  expect(mocks.copy).toHaveBeenNthCalledWith(2, "hr@example.com");
  expect(mocks.store.toast).toHaveBeenLastCalledWith("Email copied");
});

it("opens editing and clears only the selected follow-up through the store", () => {
  render(<ApplicationDetail />);
  fireEvent.click(screen.getByRole("button", { name: "Edit" }));
  expect(mocks.store.openForm).toHaveBeenCalledWith("app", { x: 10, y: 20 });
  fireEvent.click(screen.getByRole("button", { name: "Clear" }));
  expect(mocks.store.updateApp).toHaveBeenCalledExactlyOnceWith("app", { followUp: undefined });
});

it("announces rejection only after status persistence succeeds", async () => {
  const setStatus = vi.mocked(mocks.store.setStatus as (id: string, status: string) => Promise<boolean>);
  setStatus.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  render(<ApplicationDetail />);
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Mark rejected" })); });
  expect(mocks.store.toast).not.toHaveBeenCalled();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Mark rejected" })); });
  expect(setStatus).toHaveBeenNthCalledWith(2, "app", "rejected");
  expect(mocks.store.toast).toHaveBeenCalledExactlyOnceWith("Marked Example as rejected", "neutral");
});

it("keeps deletion confirmation available after failure and closes on success", async () => {
  const remove = vi.mocked(mocks.store.deleteApp as (id: string) => Promise<boolean>);
  remove.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  render(<ApplicationDetail />);
  fireEvent.click(screen.getByRole("button", { name: "Delete" }));
  const confirm = screen.getByRole("dialog", { name: "Delete Example?" });
  await act(async () => { fireEvent.click(within(confirm).getByRole("button", { name: "Delete" })); });
  expect(mocks.store.closeDetail).not.toHaveBeenCalled();
  expect(mocks.store.toast).not.toHaveBeenCalled();
  await act(async () => { fireEvent.click(within(confirm).getByRole("button", { name: "Delete" })); });
  expect(remove).toHaveBeenCalledTimes(2);
  expect(mocks.store.closeDetail).toHaveBeenCalledTimes(1);
  expect(mocks.store.toast).toHaveBeenCalledExactlyOnceWith("Example deleted", "danger");
});

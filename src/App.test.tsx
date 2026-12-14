// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "./App";

const mocks = vi.hoisted(() => ({ store: {} as Record<string, unknown> }));
vi.mock("./lib/store", () => ({
  APP_ROUTES: ["dashboard", "applications", "notes", "settings"],
  StoreProvider: ({ children }: PropsWithChildren) => children,
  useStore: () => mocks.store,
}));
vi.mock("./components/AppShell", () => ({ default: ({ children }: PropsWithChildren) =>
  <section aria-label="Workspace shell">{children}</section> }));
vi.mock("./components/WorkspaceSkeleton", () => ({ default: () => <p role="status">Workspace loading</p> }));
vi.mock("./components/ApplicationForm", () => ({ default: () => <p>Application form surface</p> }));
vi.mock("./components/ApplicationDetail", () => ({ default: () => <p>Application detail surface</p> }));
vi.mock("./components/NoteForm", () => ({ default: () => <p>Note form surface</p> }));
vi.mock("./components/NoteDetail", () => ({ default: () => <p>Note detail surface</p> }));
vi.mock("./pages/Landing", () => ({ default: () => <h1>Landing page</h1> }));
vi.mock("./pages/Auth", () => ({ Login: () => <h1>Login page</h1>, Access: () => <h1>Access page</h1> }));
vi.mock("./pages/Dashboard", () => ({ default: () => <h1>Dashboard page</h1> }));
vi.mock("./pages/Applications", () => ({ default: () => <h1>Applications page</h1> }));
vi.mock("./pages/Notes", () => ({ default: () => <h1>Notes page</h1> }));
vi.mock("./pages/Settings", () => ({ default: () => <h1>Settings page</h1> }));
beforeEach(() => {
  window.matchMedia = vi.fn().mockReturnValue({ matches: false,
    addEventListener: vi.fn(), removeEventListener: vi.fn() });
  mocks.store = { route: "dashboard", user: { name: "Student" }, loading: false,
    loadError: null, retryLoad: vi.fn(), saving: false, logout: vi.fn(), toasts: [] };
});
afterEach(cleanup);

it("hides private pages and global forms while the workspace is loading", () => {
  mocks.store.loading = true;
  render(<App />);
  expect(screen.getByRole("status").textContent).toContain("Workspace loading");
  expect(screen.queryByRole("region", { name: "Workspace shell" })).toBeNull();
  expect(screen.queryByText("Application form surface")).toBeNull();
});

it("keeps failed loads separate from empty workspaces and exposes recovery actions", () => {
  mocks.store.loading = true;
  mocks.store.loadError = "Unable to load records";
  render(<App />);
  expect(screen.getByRole("alert").textContent).toBe("Unable to load records");
  expect(screen.queryByText("Workspace loading")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  fireEvent.click(screen.getByRole("button", { name: "Log out" }));
  expect(mocks.store.retryLoad).toHaveBeenCalledTimes(1);
  expect(mocks.store.logout).toHaveBeenCalledTimes(1);
  expect(screen.queryByText("Note form surface")).toBeNull();
});

it.each(["dashboard", "applications", "notes", "settings"])(
  "renders the %s page inside the workspace shell", async (route) => {
    mocks.store.route = route;
    render(<App />);
    const title = route[0].toUpperCase() + route.slice(1) + " page";
    expect(await screen.findByRole("heading", { name: title })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Workspace shell" })).toBeTruthy();
    expect(screen.getByText("Application form surface")).toBeTruthy();
  },
);

it.each(["landing", "login", "access"])("renders public %s without private surfaces", async (route) => {
  mocks.store.route = route;
  mocks.store.user = null;
  render(<App />);
  const title = route[0].toUpperCase() + route.slice(1) + " page";
  expect(await screen.findByRole("heading", { name: title })).toBeTruthy();
  expect(screen.queryByRole("region", { name: "Workspace shell" })).toBeNull();
  expect(screen.queryByText("Application detail surface")).toBeNull();
});

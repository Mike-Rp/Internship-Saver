// @vitest-environment jsdom
import { lazy, Suspense, useState, type ComponentType } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AppShell from "./AppShell";

const mocks = vi.hoisted(() => ({ store: vi.fn() }));
vi.mock("../lib/store", () => ({
  useStore: () => mocks.store(),
  useMediaQuery: () => true,
  useIsMobile: () => false,
  originFrom: () => undefined,
}));

let finishLoading!: (value: { default: ComponentType }) => void;
function Harness() {
  const [route, setRoute] = useState("dashboard");
  const [Applications] = useState(() =>
    lazy(
      () =>
        new Promise<{ default: ComponentType }>((resolve) => {
          finishLoading = resolve;
        }),
    ),
  );
  mocks.store.mockReturnValue({
    route,
    navigate: setRoute,
    user: { name: "Student", email: "student@example.com" },
    openForm: vi.fn(),
    logout: vi.fn(),
    isDark: false,
    toggleTheme: vi.fn(),
  });
  return (
    <Suspense fallback={<p>Loading entire app</p>}>
      <AppShell>
        {route === "applications" ? (
          <Applications />
        ) : (
          <h1>{route === "notes" ? "Your notes" : "Your dashboard"}</h1>
        )}
      </AppShell>
    </Suspense>
  );
}

beforeEach(() => {
  window.matchMedia = vi
    .fn()
    .mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() });
  render(<Harness />);
});
afterEach(cleanup);

describe("page navigation", () => {
  it("preserves accessible navigation and current-page markers when the sidebar collapses", () => {
    const sidebar = screen.getByRole("complementary");
    fireEvent.click(within(sidebar).getByRole("button", { name: "Collapse sidebar" }));
    expect(within(sidebar).getByRole("button", { name: "Expand sidebar" })).toBeTruthy();
    fireEvent.click(within(sidebar).getByRole("button", { name: "Notes" }));
    expect(within(sidebar).getByRole("button", { name: "Notes" }).getAttribute("aria-current")).toBe("page");
    expect(within(screen.getByRole("navigation", { name: "Primary" }))
      .getByRole("button", { name: "Notes" }).getAttribute("aria-current")).toBe("page");
    expect(within(sidebar).getByRole("button", { name: "Dashboard" }).hasAttribute("aria-current"))
      .toBe(false);
    fireEvent.click(within(sidebar).getByRole("button", { name: "Expand sidebar" }));
    expect(within(sidebar).getByRole("button", { name: "Collapse sidebar" })).toBeTruthy();
  });

  it("opens the existing application form from both navigation surfaces and delegates logout", () => {
    const store = mocks.store();
    const sidebar = screen.getByRole("complementary");
    fireEvent.click(within(sidebar).getByRole("button", { name: "Add Application" }));
    fireEvent.click(within(screen.getByRole("navigation", { name: "Primary" }))
      .getByRole("button", { name: "Add application" }));
    expect(store.openForm).toHaveBeenCalledTimes(2);
    expect(store.openForm).toHaveBeenCalledWith(null, undefined);
    fireEvent.click(within(sidebar).getByRole("button", { name: "Log out" }));
    expect(store.logout).toHaveBeenCalledTimes(1);
  });
  it("keeps the app shell visible while a destination page is loading", async () => {
    const sidebar = screen.getByRole("complementary");
    fireEvent.click(screen.getAllByRole("button", { name: "Applications" })[0]);
    expect(screen.getByRole("status").textContent).toBe("Loading page…");
    expect(screen.getByRole("complementary")).toBe(sidebar);
    expect(screen.queryByText("Loading entire app")).toBeNull();
    await act(async () => finishLoading({ default: () => <h1>Your applications</h1> }));
    expect(screen.getByRole("heading", { name: "Your applications" })).toBeTruthy();
    expect(screen.getByRole("complementary")).toBe(sidebar);
  });

  it("can navigate away from an unresolved page without waiting for an exit animation", () => {
    fireEvent.click(screen.getAllByRole("button", { name: "Applications" })[0]);
    fireEvent.click(screen.getAllByRole("button", { name: "Notes" })[0]);
    expect(screen.getByRole("heading", { name: "Your notes" })).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Dashboard" })[0]);
    expect(screen.getByRole("heading", { name: "Your dashboard" })).toBeTruthy();
  });

  it("never starts a destination page at zero opacity", () => {
    fireEvent.click(screen.getAllByRole("button", { name: "Notes" })[0]);
    const content = screen.getByRole("heading", { name: "Your notes" }).parentElement;
    expect(content?.style.opacity).not.toBe("0");
  });
});

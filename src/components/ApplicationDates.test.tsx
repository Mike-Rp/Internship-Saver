// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SEED, type Application } from "../lib/data";
import ApplicationDetail from "./ApplicationDetail";
import ApplicationForm from "./ApplicationForm";
import Applications from "../pages/Applications";

const mocks = vi.hoisted(() => ({ store: {} as Record<string, unknown> }));
vi.mock("../lib/store", () => ({
  useStore: () => mocks.store,
  useIsMobile: () => false,
  originFrom: () => undefined,
}));

function app(status: Application["status"]): Application {
  return {
    ...SEED[0],
    id: status,
    company: `${status} company`,
    dateApplied: "2026-12-01",
    status,
    images: [],
    timeline: {},
  };
}

beforeEach(() => {
  window.matchMedia = vi
    .fn()
    .mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() });
  HTMLElement.prototype.scrollTo = vi.fn();
  mocks.store = {
    apps: [],
    saving: false,
    notes: [],
    form: { open: true, id: null },
    detail: { open: true, id: null },
    closeDetail: vi.fn(),
    closeForm: vi.fn(),
    openForm: vi.fn(),
    openDetail: vi.fn(),
    toast: vi.fn(),
  };
});
afterEach(cleanup);

describe("application date wording", () => {
  it.each(["saved", "applied", "interview"] as const)(
    "labels %s dates correctly in details",
    (status) => {
      mocks.store.apps = [app(status)];
      mocks.store.detail = { open: true, id: status };
      render(<ApplicationDetail />);
      const label = status === "saved" ? "Saved" : "Applied";
      expect(screen.getByText(`${label} Dec 1, 2026`)).toBeTruthy();
      if (status === "saved") expect(screen.queryByText("Applied Dec 1, 2026")).toBeNull();
    },
  );

  it("uses a neutral list heading and labels mixed Saved and submitted dates in list and board views", async () => {
    mocks.store.apps = [app("saved"), app("applied")];
    render(<Applications />);
    expect(screen.getByText("Date")).toBeTruthy();
    expect(screen.getByText("Saved Dec 1")).toBeTruthy();
    expect(screen.getByText("Applied Dec 1")).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "Board" }));
    await waitFor(() => expect(screen.queryByText("Date")).toBeNull());
    expect(screen.getByText("Saved Dec 1")).toBeTruthy();
    expect(screen.getByText("Applied Dec 1")).toBeTruthy();
  });

  it.each(["saved", "applied"] as const)(
    "uses matching date wording in %s review and editing",
    async (status) => {
      mocks.store.apps = [app(status)];
      mocks.store.form = { open: true, id: status };
      render(<ApplicationForm />);
      const label = status === "saved" ? "Date saved" : "Date applied";
      const reviewLabel = screen.getByText(label);
      expect(reviewLabel.nextElementSibling?.textContent).toBe("Dec 1, 2026");
      if (status === "saved") expect(screen.queryByText("Date applied")).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Go to step 2: How you applied" }));
      const dateControl = await screen.findByLabelText(label);
      expect(dateControl.textContent).toContain("Dec 1, 2026");
    },
  );
});

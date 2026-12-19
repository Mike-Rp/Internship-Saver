// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Application, Status } from "../lib/data";
import Applications from "./Applications";

const mocks = vi.hoisted(() => ({ apps: [] as Application[] }));
vi.mock("../lib/store", () => ({
  useStore: () => ({
    apps: mocks.apps,
    openForm: vi.fn(),
    openDetail: vi.fn(),
    setStatus: vi.fn(),
    toast: vi.fn(),
  }),
  useIsMobile: () => false,
  originFrom: () => undefined,
}));

function application(id: string, company: string, status: Status): Application {
  return {
    id,
    company,
    role: "Intern",
    setup: "remote",
    location: "",
    platform: "other",
    dateApplied: "2026-12-01",
    status,
    progress: 30,
    notes: "",
    images: [],
    timeline: {},
  };
}
beforeEach(() => {
  window.matchMedia = vi
    .fn()
    .mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() });
  mocks.apps = [
    { ...application("one", "Alpha Assessment", "codeAssessment"),
      role: "Frontend Intern", location: "Quezon City", platform: "linkedin", applicationType: "job" },
    { ...application("two", "Beta Confirmation", "emailConfirmation"), applicationType: "internship" },
    application("three", "Gamma Applied", "applied"),
  ];
  render(<Applications />);
});
afterEach(cleanup);

describe("application status dropdown", () => {
  it("shows application type badges in both list and board views", async () => {
    expect(screen.getByText("Job")).toBeTruthy();
    expect(screen.getByText("Internship")).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "Board" }));
    await waitFor(() => expect(document.querySelector('[data-column="applied"]')).not.toBeNull());
    expect(screen.getByText("Job")).toBeTruthy();
    expect(screen.getByText("Internship")).toBeTruthy();
  });

  it.each([["job", "Alpha Assessment", "Beta Confirmation"],
    ["internship", "Beta Confirmation", "Alpha Assessment"]])(
    "searches the %s classification", async (query, matched, excluded) => {
      fireEvent.change(screen.getByRole("textbox", { name: "Search applications" }), { target: { value: query } });
      await waitFor(() => expect(screen.queryByText(excluded)).toBeNull());
      expect(screen.getByText(matched)).toBeTruthy();
      expect(screen.queryByText("Gamma Applied")).toBeNull();
    },
  );
  it.each(["  FRONTEND  ", "Quezon City", "LinkedIn"])(
    "searches role, location, and platform metadata: %s", async (query) => {
      fireEvent.change(screen.getByRole("textbox", { name: "Search applications" }), {
        target: { value: query },
      });
      await waitFor(() => expect(screen.queryByText("Beta Confirmation")).toBeNull());
      expect(screen.getByText("Alpha Assessment")).toBeTruthy();
      expect(screen.queryByText("Gamma Applied")).toBeNull();
      fireEvent.click(screen.getByRole("combobox"));
      expect(screen.getByRole("option", { name: /^All statuses.*1$/ })).toBeTruthy();
      expect(screen.getByRole("option", { name: /^Code assessment.*1$/ })).toBeTruthy();
      expect(mocks.apps).toHaveLength(3);
    },
  );
  it("replaces the status chips with one dropdown containing the new statuses and counts", () => {
    expect(screen.getAllByRole("combobox")).toHaveLength(1);
    fireEvent.click(screen.getByRole("combobox"));
    expect(screen.getByRole("option", { name: /^All statuses.*3$/ })).toBeTruthy();
    expect(screen.getByRole("option", { name: /^Code assessment.*1$/ })).toBeTruthy();
    expect(screen.getByRole("option", { name: /^Email confirmation received.*1$/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^All 3$/ })).toBeNull();
  });

  it("filters the application list by the assessment status", async () => {
    fireEvent.click(screen.getByRole("combobox"));
    fireEvent.click(screen.getByRole("option", { name: /^Code assessment/ }));
    await waitFor(() => expect(screen.queryByText("Beta Confirmation")).toBeNull());
    expect(screen.getByText("Alpha Assessment")).toBeTruthy();
    expect(screen.queryByText("Gamma Applied")).toBeNull();
  });

  it("combines search with confirmation status filtering", async () => {
    fireEvent.click(screen.getByRole("combobox"));
    fireEvent.click(screen.getByRole("option", { name: /^Email confirmation received/ }));
    fireEvent.change(screen.getByRole("textbox", { name: "Search applications" }), {
      target: { value: "Beta" },
    });
    fireEvent.click(screen.getByRole("combobox"));
    expect(screen.getByRole("option", { name: /^All statuses.*1$/ })).toBeTruthy();
    expect(screen.getByRole("option", { name: /^Code assessment.*0$/ })).toBeTruthy();
    await waitFor(() => expect(screen.queryByText("Alpha Assessment")).toBeNull());
    expect(screen.getByText("Beta Confirmation")).toBeTruthy();
  });

  it("keeps the selected status filter when switching to board view", async () => {
    fireEvent.click(screen.getByRole("combobox"));
    fireEvent.click(screen.getByRole("option", { name: /^Code assessment/ }));
    fireEvent.click(screen.getByRole("radio", { name: "Board" }));
    await waitFor(() =>
      expect(document.querySelector('[data-column="codeAssessment"]')).not.toBeNull(),
    );
    expect(screen.getByRole("combobox").textContent).toContain("Code assessment");
    expect(screen.getByText("Alpha Assessment")).toBeTruthy();
    expect(screen.queryByText("Beta Confirmation")).toBeNull();
  });
});

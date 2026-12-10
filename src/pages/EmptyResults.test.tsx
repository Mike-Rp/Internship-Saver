// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SEED } from "../lib/data";
import { SEED_NOTES } from "../lib/notes";
import Applications from "./Applications";
import Notes from "./Notes";

const mocks = vi.hoisted(() => ({
  store: {} as Record<string, unknown>,
  openForm: vi.fn(),
  openNoteForm: vi.fn(),
}));
vi.mock("../lib/store", () => ({
  useStore: () => mocks.store,
  useIsMobile: () => false,
  originFrom: () => undefined,
}));

beforeEach(() => {
  vi.clearAllMocks();
  window.matchMedia = vi
    .fn()
    .mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() });
  window.scrollTo = vi.fn();
  mocks.store = {
    apps: [
      { ...SEED[0], company: "Alpha Company", status: "applied", images: [] },
      { ...SEED[1], company: "Beta Company", status: "saved", images: [] },
    ],
    notes: [
      {
        ...SEED_NOTES[0],
        title: "Alpha Note",
        status: "toapply",
        pinned: false,
        images: [],
        links: [],
        deadline: undefined,
      },
      {
        ...SEED_NOTES[1],
        title: "Beta Note",
        status: "applied",
        pinned: false,
        images: [],
        links: [],
        deadline: undefined,
      },
    ],
    saving: false,
    openForm: mocks.openForm,
    openNoteForm: mocks.openNoteForm,
    toast: vi.fn(),
    openDetail: vi.fn(),
    openNoteDetail: vi.fn(),
  };
});
afterEach(cleanup);

function statusFilter(label: string) {
  fireEvent.click(screen.getByRole("combobox", { name: "Filter by status" }));
  fireEvent.click(screen.getByRole("option", { name: new RegExp(`^${label}`) }));
}

describe("Applications empty and no-results states", () => {
  it("keeps a genuinely empty workspace distinct even with a search and filter selected", () => {
    mocks.store.apps = [];
    render(<Applications />);
    fireEvent.change(screen.getByRole("textbox", { name: "Search applications" }), {
      target: { value: "missing" },
    });
    statusFilter("Offer");
    const empty = screen.getByRole("region", { name: "No applications yet" });
    expect(within(empty).queryByRole("button", { name: "Clear search" })).toBeNull();
    expect(within(empty).queryByRole("button", { name: "Reset filter" })).toBeNull();
    fireEvent.click(within(empty).getByRole("button", { name: "Add application" }));
    expect(mocks.openForm).toHaveBeenCalledWith(null, undefined);
    expect(screen.queryByRole("heading", { name: "No matching applications" })).toBeNull();
  });

  it.each(["List", "Board"])(
    "provides a clear-search action for no matches in %s view",
    async (view) => {
      render(<Applications />);
      if (view === "Board") {
        fireEvent.click(screen.getByRole("radio", { name: "Board" }));
        await waitFor(() => expect(document.querySelector("[data-column]")).not.toBeNull());
      }
      const search = screen.getByRole("textbox", { name: "Search applications" });
      fireEvent.change(search, { target: { value: "not-a-company" } });
      const empty = screen.getByRole("region", { name: "No matching applications" });
      expect(within(empty).queryByRole("button", { name: "Reset filter" })).toBeNull();
      expect(within(empty).queryByRole("button", { name: "Add application" })).toBeNull();
      fireEvent.click(within(empty).getByRole("button", { name: "Clear search" }));
      expect(search).toHaveProperty("value", "");
      expect(document.activeElement).toBe(search);
      expect(await screen.findByText("Alpha Company")).toBeTruthy();
      expect(screen.getByRole("radio", { name: view }).getAttribute("aria-checked")).toBe("true");
    },
  );

  it("offers only Reset filter when a status hides every record", () => {
    render(<Applications />);
    statusFilter("Offer");
    const empty = screen.getByRole("region", { name: "No matching applications" });
    expect(within(empty).queryByRole("button", { name: "Clear search" })).toBeNull();
    fireEvent.click(within(empty).getByRole("button", { name: "Reset filter" }));
    expect(screen.getByText("Alpha Company")).toBeTruthy();
    expect(screen.getByText("Beta Company")).toBeTruthy();
  });

  it("resets search and status independently when both are active", () => {
    render(<Applications />);
    const search = screen.getByRole("textbox", { name: "Search applications" });
    fireEvent.change(search, { target: { value: "Alpha" } });
    statusFilter("Offer");
    let empty = screen.getByRole("region", { name: "No matching applications" });
    fireEvent.click(within(empty).getByRole("button", { name: "Reset filter" }));
    expect(search).toHaveProperty("value", "Alpha");
    expect(screen.getByText("Alpha Company")).toBeTruthy();
    expect(screen.queryByText("Beta Company")).toBeNull();
    statusFilter("Offer");
    empty = screen.getByRole("region", { name: "No matching applications" });
    fireEvent.click(within(empty).getByRole("button", { name: "Clear search" }));
    expect(search).toHaveProperty("value", "");
    expect(screen.getByRole("combobox", { name: "Filter by status" }).textContent).toContain(
      "Offer",
    );
    empty = screen.getByRole("region", { name: "No matching applications" });
    expect(within(empty).getByRole("button", { name: "Reset filter" })).toBeTruthy();
    expect(within(empty).queryByRole("button", { name: "Clear search" })).toBeNull();
  });

  it("shows first-application guidance in an empty board", async () => {
    mocks.store.apps = [];
    render(<Applications />);
    fireEvent.click(screen.getByRole("radio", { name: "Board" }));
    await waitFor(() =>
      expect(screen.getAllByRole("region", { name: "No applications yet" })).toHaveLength(1),
    );
    expect(screen.getByRole("region", { name: "No applications yet" })).toBeTruthy();
    expect(document.querySelector("[data-column]")).toBeNull();
  });
});

describe("Notes empty and no-results states", () => {
  it("offers note creation when there are no records even with an active search and filter", () => {
    mocks.store.notes = [];
    render(<Notes />);
    fireEvent.change(screen.getByRole("textbox", { name: "Search notes" }), {
      target: { value: "missing" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Pinned/ }));
    const empty = screen.getByRole("region", { name: "No notes yet" });
    expect(within(empty).queryByRole("button", { name: "Clear search" })).toBeNull();
    expect(within(empty).queryByRole("button", { name: "Reset filter" })).toBeNull();
    fireEvent.click(within(empty).getByRole("button", { name: "New note" }));
    expect(mocks.openNoteForm).toHaveBeenCalledWith(null, undefined);
  });

  it.each(["Grid", "List"])("provides clear-search recovery in %s view", async (view) => {
    render(<Notes />);
    fireEvent.click(screen.getByRole("radio", { name: view }));
    const search = screen.getByRole("textbox", { name: "Search notes" });
    fireEvent.change(search, { target: { value: "unmatched-query" } });
    const empty = screen.getByRole("region", { name: "No matching notes" });
    expect(within(empty).queryByRole("button", { name: "Reset filter" })).toBeNull();
    fireEvent.click(within(empty).getByRole("button", { name: "Clear search" }));
    expect(search).toHaveProperty("value", "");
    expect(document.activeElement).toBe(search);
    expect(await screen.findByText("Alpha Note")).toBeTruthy();
    expect(screen.getByRole("radio", { name: view }).getAttribute("aria-checked")).toBe("true");
  });

  it("offers filter recovery for an empty Pinned view without calling the workspace empty", () => {
    render(<Notes />);
    fireEvent.click(screen.getByRole("button", { name: /^Pinned/ }));
    const empty = screen.getByRole("region", { name: "No matching notes" });
    expect(within(empty).queryByRole("button", { name: "Clear search" })).toBeNull();
    fireEvent.click(within(empty).getByRole("button", { name: "Reset filter" }));
    expect(screen.getByText("Alpha Note")).toBeTruthy();
    expect(screen.getByText("Beta Note")).toBeTruthy();
  });

  it("preserves search when resetting the filter and preserves the filter when clearing search", () => {
    render(<Notes />);
    const search = screen.getByRole("textbox", { name: "Search notes" });
    fireEvent.change(search, { target: { value: "Alpha" } });
    fireEvent.click(screen.getByRole("button", { name: /^Applied/ }));
    let empty = screen.getByRole("region", { name: "No matching notes" });
    fireEvent.click(within(empty).getByRole("button", { name: "Reset filter" }));
    expect(search).toHaveProperty("value", "Alpha");
    expect(screen.getByText("Alpha Note")).toBeTruthy();
    expect(screen.queryByText("Beta Note")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Applied/ }));
    empty = screen.getByRole("region", { name: "No matching notes" });
    fireEvent.click(within(empty).getByRole("button", { name: "Clear search" }));
    expect(search).toHaveProperty("value", "");
    expect(screen.getByRole("button", { name: /^Applied/ }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    expect(screen.getByText("Beta Note")).toBeTruthy();
    expect(screen.queryByText("Alpha Note")).toBeNull();
  });
});

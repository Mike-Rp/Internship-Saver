// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import NoteForm from "./NoteForm";

const mocks = vi.hoisted(() => ({
  store: {} as Record<string, unknown>,
  close: vi.fn(),
  add: vi.fn(),
  update: vi.fn(),
}));
vi.mock("../lib/store", () => ({ useStore: () => mocks.store, useIsMobile: () => false }));

beforeEach(() => {
  vi.resetAllMocks();
  window.matchMedia = vi
    .fn()
    .mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() });
  mocks.add.mockResolvedValue("new-note");
  mocks.update.mockResolvedValue(true);
  mocks.store = {
    noteForm: { open: true, id: null },
    notes: [],
    closeNoteForm: mocks.close,
    addNote: mocks.add,
    updateNote: mocks.update,
    toast: vi.fn(),
    saving: false,
  };
});
afterEach(cleanup);

function changeTitle(value = "My unsaved note") {
  fireEvent.change(screen.getByLabelText("Title"), { target: { value } });
}
function confirmation() {
  return screen.getByRole("dialog", { name: "Discard changes?" });
}

describe("note discard confirmation", () => {
  it.each(["Close", "Cancel"])(
    "closes an untouched new note through %s without confirmation",
    (name) => {
      render(<NoteForm />);
      fireEvent.click(screen.getByRole("button", { name }));
      expect(mocks.close).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole("dialog", { name: "Discard changes?" })).toBeNull();
    },
  );

  it("closes an untouched existing note without confirmation", () => {
    mocks.store.noteForm = { open: true, id: "existing" };
    mocks.store.notes = [
      {
        id: "existing",
        title: "Existing note",
        platform: "other",
        body: "Original text",
        links: [],
        images: [],
        reminder: false,
        status: "toapply",
        pinned: false,
        createdAt: 0,
      },
    ];
    render(<NoteForm />);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(mocks.close).toHaveBeenCalledTimes(1);
  });

  it.each(["Close", "Cancel"])("asks before closing a changed note through %s", (name) => {
    render(<NoteForm />);
    changeTitle();
    fireEvent.click(screen.getByRole("button", { name }));
    expect(confirmation()).toBeTruthy();
    expect(mocks.close).not.toHaveBeenCalled();
  });

  it("keeps entered text when Keep editing is selected", async () => {
    render(<NoteForm />);
    changeTitle();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    fireEvent.click(within(confirmation()).getByRole("button", { name: "Keep editing" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Discard changes?" })).toBeNull(),
    );
    expect(screen.getByLabelText("Title")).toHaveProperty("value", "My unsaved note");
    expect(mocks.close).not.toHaveBeenCalled();
  });

  it("closes without saving only after Discard is confirmed", () => {
    render(<NoteForm />);
    changeTitle();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    fireEvent.click(within(confirmation()).getByRole("button", { name: "Discard" }));
    expect(mocks.close).toHaveBeenCalledTimes(1);
    expect(mocks.add).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("does not warn after changes have been reverted", () => {
    render(<NoteForm />);
    changeTitle();
    changeTitle("");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(mocks.close).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog", { name: "Discard changes?" })).toBeNull();
  });

  it("protects typed links even before they have been added to the note", () => {
    render(<NoteForm />);
    fireEvent.change(screen.getByRole("textbox", { name: "Link URL" }), {
      target: { value: "unfinished link" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(confirmation()).toBeTruthy();
    expect(mocks.close).not.toHaveBeenCalled();
  });

  it("opens confirmation on Escape and a second Escape cancels without discarding", async () => {
    render(<NoteForm />);
    changeTitle();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(confirmation()).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Discard changes?" })).toBeNull(),
    );
    expect(mocks.close).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Title")).toHaveProperty("value", "My unsaved note");
  });

  it("opens confirmation when the note backdrop is clicked", () => {
    render(<NoteForm />);
    changeTitle();
    const dialog = screen.getByRole("dialog", { name: "New note" });
    const backdrop = dialog.parentElement!.parentElement!.firstElementChild!;
    fireEvent.click(backdrop);
    expect(confirmation()).toBeTruthy();
    expect(mocks.close).not.toHaveBeenCalled();
  });

  it("does not show confirmation when saving succeeds", async () => {
    render(<NoteForm />);
    changeTitle();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save note" }));
    });
    expect(mocks.add).toHaveBeenCalledTimes(1);
    expect(mocks.close).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog", { name: "Discard changes?" })).toBeNull();
  });

  it("keeps failed saves dirty and protected from accidental dismissal", async () => {
    mocks.add.mockResolvedValue(null);
    render(<NoteForm />);
    changeTitle();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save note" }));
    });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(confirmation()).toBeTruthy();
    expect(mocks.close).not.toHaveBeenCalled();
  });

  it("resets the snapshot when opening another note", () => {
    const view = render(<NoteForm />);
    changeTitle();
    mocks.store.noteForm = { open: false, id: null };
    view.rerender(<NoteForm />);
    mocks.store.noteForm = { open: true, id: null };
    view.rerender(<NoteForm />);
    expect(screen.getByLabelText("Title")).toHaveProperty("value", "");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(mocks.close).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog", { name: "Discard changes?" })).toBeNull();
  });
});

describe("note draft validation", () => {
  it("focuses an empty required title without attempting a write", () => {
    render(<NoteForm />);
    fireEvent.click(screen.getByRole("button", { name: "Save note" }));
    expect(screen.getByRole("alert").textContent).toContain("Give this note a title");
    expect(document.activeElement).toBe(screen.getByLabelText("Title"));
    expect(mocks.add).not.toHaveBeenCalled();
  });

  it.each([
    ["Example", "Developer", "Developer at Example"],
    ["Example", "", "Example"],
    ["", "Developer", "Developer"],
  ])("derives a missing title from company %s and position %s", async (company, position, title) => {
    render(<NoteForm />);
    fireEvent.change(screen.getByLabelText(/^Company/), { target: { value: ` ${company} ` } });
    fireEvent.change(screen.getByLabelText(/^Position/), { target: { value: ` ${position} ` } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Save note" })); });
    expect(mocks.add).toHaveBeenCalledWith(expect.objectContaining({ title }));
  });

  it("blocks an invalid pending link, focuses it, and preserves the rest of the draft", () => {
    render(<NoteForm />);
    changeTitle("Valid title");
    const link = screen.getByRole("textbox", { name: "Link URL" });
    fireEvent.change(link, { target: { value: "javascript:alert(1)" } });
    fireEvent.click(screen.getByRole("button", { name: "Save note" }));
    expect(screen.getByRole("alert").textContent).toContain("doesn’t look like a link");
    expect(document.activeElement).toBe(link);
    expect(screen.getByLabelText("Title")).toHaveProperty("value", "Valid title");
    expect(mocks.add).not.toHaveBeenCalled();
    expect(mocks.close).not.toHaveBeenCalled();
  });
});

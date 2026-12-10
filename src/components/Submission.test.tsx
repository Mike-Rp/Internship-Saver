// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ApplicationForm from "./ApplicationForm";
import NoteForm from "./NoteForm";
import Notes from "../pages/Notes";

const mocks = vi.hoisted(() => ({
  store: {} as Record<string, unknown>,
  addApp: vi.fn(),
  updateApp: vi.fn(),
  addNote: vi.fn(),
  updateNote: vi.fn(),
  closeForm: vi.fn(),
  closeNoteForm: vi.fn(),
  toast: vi.fn(),
}));
vi.mock("../lib/store", () => ({
  useStore: () => mocks.store,
  useIsMobile: () => false,
  originFrom: () => undefined,
}));

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

beforeEach(() => {
  vi.clearAllMocks();
  window.matchMedia = vi
    .fn()
    .mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() });
  HTMLElement.prototype.scrollTo = vi.fn();
  mocks.store = {
    form: {
      open: true,
      id: null,
      prefill: { company: "Example Company", role: "Intern", platform: "other" },
    },
    noteForm: { open: true, id: null },
    apps: [],
    notes: [],
    saving: false,
    addApp: mocks.addApp,
    updateApp: mocks.updateApp,
    addNote: mocks.addNote,
    updateNote: mocks.updateNote,
    closeForm: mocks.closeForm,
    closeNoteForm: mocks.closeNoteForm,
    toast: mocks.toast,
    openNoteForm: vi.fn(),
    deleteNote: vi.fn(),
  };
});
afterEach(cleanup);

function applicationReview() {
  render(<ApplicationForm />);
  const form = screen.getByRole("dialog", { name: "New application" }).querySelector("form")!;
  for (let step = 0; step < 4; step++) fireEvent.submit(form);
  return form;
}

describe("single submission per user action", () => {
  it("blocks repeated application submissions in the same render and permits retry after failure", async () => {
    const first = deferred<boolean>();
    mocks.addApp.mockReturnValueOnce(first.promise).mockResolvedValue(true);
    const form = applicationReview();
    act(() => {
      fireEvent.submit(form);
      fireEvent.submit(form);
      fireEvent.submit(form);
    });
    expect(mocks.addApp).toHaveBeenCalledTimes(1);
    expect(
      (screen.getByRole("button", { name: "Save application" }) as HTMLButtonElement).disabled,
    ).toBe(true);
    await act(async () => first.resolve(false));
    expect(screen.getByRole("alert").textContent).toContain("were not saved");
    expect(mocks.toast).not.toHaveBeenCalled();
    expect(mocks.closeForm).not.toHaveBeenCalled();
    expect(
      (screen.getByRole("button", { name: "Save application" }) as HTMLButtonElement).disabled,
    ).toBe(false);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Retry save" }));
    });
    expect(mocks.addApp).toHaveBeenCalledTimes(2);
    expect(mocks.addApp.mock.calls[1][0].company).toBe("Example Company");
    // The successful-save animation must not allow another insert.
    act(() => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });
    expect(mocks.addApp).toHaveBeenCalledTimes(2);
  });

  it("blocks rapid note clicks and preserves the draft for retry", async () => {
    const first = deferred<string | null>();
    mocks.addNote.mockReturnValueOnce(first.promise).mockResolvedValue("saved-note");
    render(<NoteForm />);
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "An opportunity" } });
    const save = screen.getByRole("button", { name: "Save note" });
    act(() => {
      fireEvent.click(save);
      fireEvent.click(save);
      fireEvent.click(save, { detail: 0 });
    });
    expect(mocks.addNote).toHaveBeenCalledTimes(1);
    await act(async () => first.resolve(null));
    expect(screen.getByLabelText("Title")).toHaveProperty("value", "An opportunity");
    expect(screen.getByRole("alert").textContent).toContain("were not saved");
    expect(mocks.toast).not.toHaveBeenCalledWith("Note saved");
    expect(mocks.closeNoteForm).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(save);
    });
    expect(mocks.addNote).toHaveBeenCalledTimes(2);
    expect(mocks.closeNoteForm).toHaveBeenCalledTimes(1);
    fireEvent.click(save);
    expect(mocks.addNote).toHaveBeenCalledTimes(2);
  });

  it("unlocks an edited note after an unexpected rejected save", async () => {
    mocks.store.noteForm = { open: true, id: "existing" };
    mocks.store.notes = [
      {
        id: "existing",
        title: "Existing note",
        platform: "other",
        body: "Draft text",
        links: [],
        images: [],
        reminder: false,
        status: "toapply",
        pinned: false,
        createdAt: 0,
      },
    ];
    mocks.updateNote.mockRejectedValueOnce(new Error("Connection lost")).mockResolvedValue(true);
    render(<NoteForm />);
    const save = screen.getByRole("button", { name: "Save note" });
    await act(async () => {
      fireEvent.click(save);
      fireEvent.click(save);
    });
    expect(mocks.updateNote).toHaveBeenCalledTimes(1);
    expect(mocks.closeNoteForm).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(expect.stringContaining("try again"), "danger");
    await act(async () => {
      fireEvent.click(save);
    });
    expect(mocks.updateNote).toHaveBeenCalledTimes(2);
    expect(mocks.closeNoteForm).toHaveBeenCalledTimes(1);
  });

  it("blocks repeated Enter and overlapping quick-capture clicks without clearing failed text", async () => {
    const first = deferred<string | null>();
    mocks.addNote.mockReturnValueOnce(first.promise).mockResolvedValue("saved-note");
    render(<Notes />);
    const input = screen.getByRole("textbox", { name: "Quick capture" });
    fireEvent.change(input, { target: { value: "Research this company" } });
    const save = screen.getByRole("button", { name: "Save" });
    act(() => {
      fireEvent.keyDown(input, { key: "Enter" });
      fireEvent.keyDown(input, { key: "Enter" });
      fireEvent.keyDown(input, { key: "Enter", repeat: true });
      fireEvent.click(save);
    });
    expect(mocks.addNote).toHaveBeenCalledTimes(1);
    await act(async () => first.resolve(null));
    expect(input).toHaveProperty("value", "Research this company");
    expect(screen.getByRole("alert").textContent).toContain("was not saved");
    expect(mocks.toast).not.toHaveBeenCalledWith("Note saved");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Retry save" }));
    });
    expect(mocks.addNote).toHaveBeenCalledTimes(2);
    expect(input).toHaveProperty("value", "");
    fireEvent.keyDown(input, { key: "Enter" });
    expect(mocks.addNote).toHaveBeenCalledTimes(2);
  });

  it("does not submit quick capture for held Enter or an IME confirmation", () => {
    render(<Notes />);
    const input = screen.getByRole("textbox", { name: "Quick capture" });
    fireEvent.change(input, { target: { value: "A note" } });
    fireEvent.keyDown(input, { key: "Enter", repeat: true });
    fireEvent.keyDown(input, { key: "Enter", isComposing: true });
    expect(mocks.addNote).not.toHaveBeenCalled();
  });

  it("deduplicates concurrent screenshot pastes and allows a later paste", async () => {
    const first = deferred<string | null>();
    mocks.addNote.mockReturnValueOnce(first.promise).mockResolvedValue("second-image");
    const create = vi.fn((_file: Blob) => "blob:preview"),
      revoke = vi.fn();
    const originalCreate = URL.createObjectURL,
      originalRevoke = URL.revokeObjectURL;
    URL.createObjectURL = create;
    URL.revokeObjectURL = revoke;
    try {
      render(<Notes />);
      const input = screen.getByRole("textbox", { name: "Quick capture" });
      const paste = () =>
        fireEvent.paste(input, {
          clipboardData: { files: [new File(["image"], "shot.png", { type: "image/png" })] },
        });
      act(() => {
        paste();
        paste();
        paste();
      });
      expect(mocks.addNote).toHaveBeenCalledTimes(1);
      expect(create).toHaveBeenCalledTimes(1);
      await act(async () => first.resolve(null));
      expect(revoke).toHaveBeenCalledTimes(1);
      expect(screen.getByRole("alert").textContent).toContain("screenshot note was not saved");
      expect(mocks.toast).not.toHaveBeenCalledWith("Screenshot saved");
      // A new paste must not silently replace the images kept for retry.
      paste();
      expect(mocks.addNote).toHaveBeenCalledTimes(1);
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Retry screenshot save" }));
      });
      expect(mocks.addNote).toHaveBeenCalledTimes(2);
      expect(create.mock.calls[1][0]).toBe(create.mock.calls[0][0]);
      await waitFor(() => expect(revoke).toHaveBeenCalledTimes(2));
      expect(screen.queryByRole("alert")).toBeNull();
      await act(async () => {
        paste();
      });
      expect(mocks.addNote).toHaveBeenCalledTimes(3);
    } finally {
      URL.createObjectURL = originalCreate;
      URL.revokeObjectURL = originalRevoke;
    }
  });
});

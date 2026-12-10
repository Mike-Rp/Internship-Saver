// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SEED } from "../lib/data";
import { SEED_NOTES } from "../lib/notes";
import ApplicationForm from "./ApplicationForm";
import NoteForm from "./NoteForm";

const mocks = vi.hoisted(() => ({
  store: {} as Record<string, unknown>,
  updateApp: vi.fn(),
  updateNote: vi.fn(),
}));
vi.mock("../lib/store", () => ({
  useStore: () => mocks.store,
  useIsMobile: () => false,
  originFrom: () => undefined,
}));
beforeEach(() => {
  vi.clearAllMocks();
  mocks.updateApp.mockResolvedValue(false);
  mocks.updateNote.mockResolvedValue(false);
  window.matchMedia = vi
    .fn()
    .mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() });
  HTMLElement.prototype.scrollTo = vi.fn();
  window.scrollTo = vi.fn();
  mocks.store = {
    saving: false,
    closeForm: vi.fn(),
    closeNoteForm: vi.fn(),
    toast: vi.fn(),
    updateApp: mocks.updateApp,
    updateNote: mocks.updateNote,
  };
});
afterEach(cleanup);

describe("trim fields when saving forms", () => {
  it("accepts a padded email and trims application fields without collapsing paragraphs", async () => {
    mocks.store.apps = [
      {
        ...SEED[0],
        platform: "email",
        images: [],
        company: " Company ",
        role: " Intern ",
        location: " Manila ",
        contactEmail: " hr@example.com ",
        notes: " \nFirst\n\n  Indented  line\n ",
      },
    ];
    mocks.store.form = { open: true, id: SEED[0].id };
    render(<ApplicationForm />);
    fireEvent.submit(screen.getByRole("dialog").querySelector("form")!);
    await waitFor(() => expect(mocks.updateApp).toHaveBeenCalledTimes(1));
    expect(mocks.updateApp).toHaveBeenCalledWith(
      SEED[0].id,
      expect.objectContaining({
        company: "Company",
        role: "Intern",
        location: "Manila",
        contactEmail: "hr@example.com",
        notes: "First\n\n  Indented  line",
      }),
    );
    expect(mocks.store.closeForm).not.toHaveBeenCalled();
  });

  it("trims note fields and links while preserving the editable draft after a failed save", async () => {
    mocks.store.notes = [
      {
        ...SEED_NOTES[0],
        images: [],
        title: " Title ",
        company: " Company ",
        position: " Intern ",
        body: " \nFirst\n\n  Indented  line\n ",
        links: [{ id: "link", url: " https://example.com/jobs ", label: " Job  post " }],
      },
    ];
    mocks.store.noteForm = { open: true, id: SEED_NOTES[0].id };
    render(<NoteForm />);
    fireEvent.click(screen.getByRole("button", { name: "Save note" }));
    await waitFor(() => expect(mocks.updateNote).toHaveBeenCalledTimes(1));
    expect(mocks.updateNote).toHaveBeenCalledWith(
      SEED_NOTES[0].id,
      expect.objectContaining({
        title: "Title",
        company: "Company",
        position: "Intern",
        body: "First\n\n  Indented  line",
        links: [{ id: "link", url: "https://example.com/jobs", label: "Job  post" }],
      }),
    );
    expect(screen.getByLabelText("Title")).toHaveProperty("value", " Title ");
    expect(mocks.store.closeNoteForm).not.toHaveBeenCalled();
  });
});

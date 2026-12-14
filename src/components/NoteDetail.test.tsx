// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Note } from "../lib/notes";
import NoteDetail from "./NoteDetail";

const mocks = vi.hoisted(() => ({ store: {} as Record<string, unknown> }));
vi.mock("../lib/store", () => ({
  useStore: () => mocks.store, useIsMobile: () => false,
  originFrom: () => ({ x: 20, y: 30 }),
}));
const note: Note = {
  id: "note", title: "Developer at Example", company: "Example", position: "Developer",
  body: "Research first", platform: "website", status: "toapply", links: [], images: [],
  pinned: false, reminder: false, createdAt: 0,
};
beforeEach(() => {
  window.matchMedia = vi.fn().mockReturnValue({
    matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn(),
  });
  mocks.store = {
    noteDetail: { open: true, id: note.id }, notes: [note],
    closeNoteDetail: vi.fn(), togglePin: vi.fn(), deleteNote: vi.fn(), toast: vi.fn(),
    openNoteForm: vi.fn(), openForm: vi.fn(), navigate: vi.fn(),
  };
});
afterEach(cleanup);

it("passes a source note and prefilled values to the application form without writing data", () => {
  render(<NoteDetail />);
  fireEvent.click(screen.getByRole("button", { name: "Move to Applications" }));
  expect(mocks.store.openForm).toHaveBeenCalledWith(null, { x: 20, y: 30 }, {
    noteId: "note", prefill: expect.objectContaining({
      company: "Example", role: "Developer", platform: "other", notes: "Research first",
    }),
  });
  expect(mocks.store.deleteNote).not.toHaveBeenCalled();
  expect(mocks.store.closeNoteDetail).not.toHaveBeenCalled();
});

it("opens editing for the selected note and navigates applied notes to Applications", () => {
  mocks.store.notes = [{ ...note, status: "applied" }];
  render(<NoteDetail />);
  fireEvent.click(screen.getByRole("button", { name: "Edit note" }));
  expect(mocks.store.openNoteForm).toHaveBeenCalledWith("note", { x: 20, y: 30 });
  expect(screen.queryByRole("button", { name: "Move to Applications" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Applied · View applications" }));
  expect(mocks.store.closeNoteDetail).toHaveBeenCalledTimes(1);
  expect(mocks.store.navigate).toHaveBeenCalledWith("applications");
});

it("announces pinning only after a successful store operation", async () => {
  const pin = vi.mocked(mocks.store.togglePin as (id: string) => Promise<boolean>);
  pin.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  render(<NoteDetail />);
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Pin" })); });
  expect(mocks.store.toast).not.toHaveBeenCalled();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Pin" })); });
  expect(pin).toHaveBeenNthCalledWith(2, "note");
  expect(mocks.store.toast).toHaveBeenCalledExactlyOnceWith("Pinned to top", "neutral");
});

it("keeps failed deletions open for retry and closes only after success", async () => {
  const remove = vi.mocked(mocks.store.deleteNote as (id: string) => Promise<boolean>);
  remove.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  render(<NoteDetail />);
  fireEvent.click(screen.getByRole("button", { name: "Delete note" }));
  const confirm = screen.getByRole("dialog", { name: "Delete this note?" });
  await act(async () => { fireEvent.click(within(confirm).getByRole("button", { name: "Delete" })); });
  expect(mocks.store.closeNoteDetail).not.toHaveBeenCalled();
  expect(mocks.store.toast).not.toHaveBeenCalled();
  await act(async () => { fireEvent.click(within(confirm).getByRole("button", { name: "Delete" })); });
  expect(remove).toHaveBeenCalledTimes(2);
  expect(mocks.store.closeNoteDetail).toHaveBeenCalledTimes(1);
  expect(mocks.store.toast).toHaveBeenCalledExactlyOnceWith("Note deleted", "danger");
});

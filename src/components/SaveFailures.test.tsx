// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SEED } from "../lib/data";
import { SEED_NOTES } from "../lib/notes";
import ApplicationForm from "./ApplicationForm";
import NoteForm from "./NoteForm";

const mocks = vi.hoisted(() => ({
  store: {} as Record<string, unknown>,
  save: vi.fn(),
  close: vi.fn(),
  toast: vi.fn(),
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
  HTMLElement.prototype.scrollTo = vi.fn();
  window.scrollTo = vi.fn();
  mocks.store = {
    saving: false,
    closeForm: mocks.close,
    closeNoteForm: mocks.close,
    toast: mocks.toast,
    addApp: mocks.save,
    updateApp: mocks.save,
    addNote: mocks.save,
    updateNote: mocks.save,
  };
});
afterEach(cleanup);

describe("recoverable failed form saves", () => {
  it.each([
    ["application", "create", "result"],
    ["application", "create", "exception"],
    ["application", "edit", "result"],
    ["application", "edit", "exception"],
    ["note", "create", "result"],
    ["note", "create", "exception"],
    ["note", "edit", "result"],
    ["note", "edit", "exception"],
  ] as const)(
    "preserves a %s %s draft after a failed %s and offers retry",
    async (kind, mode, failure) => {
      if (failure === "exception")
        mocks.save.mockRejectedValueOnce(new Error("Network unavailable"));
      else mocks.save.mockResolvedValueOnce(kind === "note" && mode === "create" ? null : false);
      mocks.save.mockResolvedValue(kind === "note" && mode === "create" ? "saved-note" : true);
      const multiline = "First line\n\n  Keep this indentation";
      if (kind === "application") {
        const draft = {
          ...SEED[0],
          company: "Draft Company",
          role: "Intern",
          notes: multiline,
          platform: "other" as const,
          link: "https://example.com/job?q=intern#apply",
          images: ["https://example.com/screenshot.png"],
        };
        mocks.store.apps = mode === "edit" ? [draft] : [];
        mocks.store.form = { open: true, id: mode === "edit" ? draft.id : null, prefill: draft };
        render(<ApplicationForm />);
        if (mode === "create") {
          const form = screen.getByRole("dialog").querySelector("form")!;
          for (let step = 0; step < 4; step++) fireEvent.submit(form);
        }
        fireEvent.submit(screen.getByRole("dialog").querySelector("form")!);
      } else {
        const draft = {
          ...SEED_NOTES[0],
          title: "My unsaved note",
          body: multiline,
          links: [],
          images: ["https://example.com/screenshot.png"],
        };
        mocks.store.notes = mode === "edit" ? [draft] : [];
        mocks.store.noteForm = { open: true, id: mode === "edit" ? draft.id : null };
        render(<NoteForm />);
        if (mode === "create") {
          fireEvent.change(screen.getByLabelText("Title"), { target: { value: draft.title } });
          fireEvent.change(screen.getByRole("textbox", { name: /^Notes/ }), {
            target: { value: multiline },
          });
        }
        fireEvent.change(screen.getByRole("textbox", { name: "Link URL" }), {
          target: { value: "https://example.com/job?role=intern#apply" },
        });
        fireEvent.change(screen.getByRole("textbox", { name: "Link label" }), {
          target: { value: "Job posting" },
        });
        fireEvent.click(screen.getByRole("button", { name: "Save note" }));
      }
      const alert = await screen.findByRole("alert");
      expect(alert.textContent).toContain("Your changes were not saved.");
      expect(alert.textContent).toContain("Your draft is still here.");
      expect(mocks.close).not.toHaveBeenCalled();
      expect(mocks.toast.mock.calls.every(([, tone]) => tone === "danger")).toBe(true);
      expect(screen.queryByText("Application saved")).toBeNull();
      expect(screen.queryByText("Changes saved")).toBeNull();
      if (kind === "note") {
        expect(screen.getByLabelText("Title")).toHaveProperty("value", "My unsaved note");
        expect(screen.getByRole("textbox", { name: /^Notes/ })).toHaveProperty("value", multiline);
        expect(screen.getByRole("textbox", { name: "Link URL" })).toHaveProperty(
          "value",
          "https://example.com/job?role=intern#apply",
        );
      } else {
        expect(screen.getByText("Draft Company")).toBeTruthy();
        await waitFor(() =>
          expect(screen.getAllByRole("button", { name: /Open screenshot 1 of 1/ })).toHaveLength(1),
        );
      }
      const retry = screen.getByRole("button", { name: "Retry save" });
      expect((retry as HTMLButtonElement).disabled).toBe(false);
      await act(async () => {
        fireEvent.click(retry);
        fireEvent.click(retry);
      });
      expect(mocks.save).toHaveBeenCalledTimes(2);
      const payload = mocks.save.mock.calls[1][mode === "edit" ? 1 : 0];
      expect(kind === "application" ? payload.notes : payload.body).toBe(multiline);
      if (kind === "application" || mode === "edit")
        expect(payload.images).toEqual(["https://example.com/screenshot.png"]);
      if (kind === "note")
        expect(payload.links).toEqual([
          expect.objectContaining({
            url: "https://example.com/job?role=intern#apply",
            label: "Job posting",
          }),
        ]);
      expect(screen.queryByRole("alert")).toBeNull();
      expect(mocks.toast.mock.calls.filter(([, tone]) => tone !== "danger")).toHaveLength(1);
      await waitFor(() => expect(mocks.close).toHaveBeenCalledTimes(1), { timeout: 1800 });
    },
  );
});

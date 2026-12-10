// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ApplicationForm from "./ApplicationForm";
import NoteForm from "./NoteForm";
import Notes from "../pages/Notes";
import { MAX_SCREENSHOT_BYTES } from "../lib/screenshots";

const mocks = vi.hoisted(() => ({
  store: {} as Record<string, unknown>,
  toast: vi.fn(),
  add: vi.fn(),
  create: vi.fn(),
  revoke: vi.fn(),
}));
vi.mock("../lib/store", () => ({
  useStore: () => mocks.store,
  useIsMobile: () => false,
  originFrom: () => undefined,
}));
const originalCreate = URL.createObjectURL,
  originalRevoke = URL.revokeObjectURL;
const valid = () => new File(["image"], "valid.png", { type: "image/png" });
const unsupported = () => new File(["image"], "unsupported.svg", { type: "image/svg+xml" });
const oversized = () =>
  new File([new Uint8Array(MAX_SCREENSHOT_BYTES + 1)], "oversized.jpg", { type: "image/jpeg" });

beforeEach(() => {
  vi.resetAllMocks();
  window.matchMedia = vi
    .fn()
    .mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() });
  HTMLElement.prototype.scrollTo = vi.fn();
  window.scrollTo = vi.fn();
  mocks.create.mockReturnValue("blob:valid");
  mocks.add.mockResolvedValue("saved-note");
  URL.createObjectURL = mocks.create;
  URL.revokeObjectURL = mocks.revoke;
  mocks.store = {
    form: {
      open: true,
      id: null,
      prefill: { company: "Company", role: "Intern", platform: "other" },
    },
    noteForm: { open: true, id: null },
    apps: [],
    notes: [],
    saving: false,
    addApp: vi.fn(),
    updateApp: vi.fn(),
    addNote: mocks.add,
    updateNote: vi.fn(),
    closeForm: vi.fn(),
    closeNoteForm: vi.fn(),
    toast: mocks.toast,
    openNoteForm: vi.fn(),
    deleteNote: vi.fn(),
  };
});
afterEach(() => {
  cleanup();
  URL.createObjectURL = originalCreate;
  URL.revokeObjectURL = originalRevoke;
});

describe("validation before screenshot preview creation", () => {
  it.each(["note", "application"])(
    "opens and removes existing screenshots with accessible controls in the %s form",
    async (kind) => {
      const images = ["https://storage.example/screenshot"];
      if (kind === "note") {
        mocks.store.noteForm = { open: true, id: "existing" };
        mocks.store.notes = [
          {
            id: "existing",
            title: "Existing note",
            platform: "other",
            body: "",
            links: [],
            images,
            reminder: false,
            status: "toapply",
            pinned: false,
            createdAt: 0,
          },
        ];
      } else
        mocks.store.form = {
          open: true,
          id: null,
          prefill: { company: "Company", role: "Intern", platform: "other", images },
        };
      render(kind === "note" ? <NoteForm /> : <ApplicationForm />);
      if (kind === "application") {
        const form = screen.getByRole("dialog").querySelector("form")!;
        for (let step = 0; step < 3; step++) fireEvent.submit(form);
        await screen.findByLabelText(/Notes/);
      }
      const context = kind === "note" ? "Existing note" : "Company";
      fireEvent.click(
        screen.getByRole("button", { name: `Open screenshot 1 of 1 for ${context}` }),
      );
      expect(screen.getByRole("dialog", { name: "Image viewer" })).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Close image" }));
      await waitFor(() =>
        expect(screen.queryByRole("dialog", { name: "Image viewer" })).toBeNull(),
      );
      fireEvent.click(
        screen.getByRole("button", { name: `Remove screenshot 1 of 1 for ${context}` }),
      );
      expect(screen.getByText(`0 / ${kind === "note" ? 12 : 8} attachments`)).toBeTruthy();
    },
  );

  it.each(["note", "application"])(
    "shows the %s count and allocates previews only for remaining slots",
    async (kind) => {
      const limit = kind === "note" ? 12 : 8;
      const images = Array.from(
        { length: limit - 1 },
        (_, index) => `https://storage.example/image-${index}`,
      );
      if (kind === "note") {
        mocks.store.noteForm = { open: true, id: "existing" };
        mocks.store.notes = [
          {
            id: "existing",
            title: "Existing note",
            platform: "other",
            body: "",
            links: [],
            images,
            reminder: false,
            status: "toapply",
            pinned: false,
            createdAt: 0,
          },
        ];
      } else
        mocks.store.form = {
          open: true,
          id: null,
          prefill: { company: "Company", role: "Intern", platform: "other", images },
        };
      render(kind === "note" ? <NoteForm /> : <ApplicationForm />);
      if (kind === "application") {
        const form = screen.getByRole("dialog").querySelector("form")!;
        for (let step = 0; step < 3; step++) fireEvent.submit(form);
        await screen.findByLabelText(/Notes/);
      }
      expect(screen.getByText(`${limit - 1} / ${limit} attachments`)).toBeTruthy();
      const files = Array.from(
        { length: 3 },
        (_, index) => new File(["image"], `new-${index}.png`, { type: "image/png" }),
      );
      const picker = document.querySelector('input[type="file"]')!;
      fireEvent.change(picker, { target: { files } });
      expect(mocks.create).toHaveBeenCalledTimes(1);
      expect(mocks.create).toHaveBeenCalledWith(files[0]);
      expect(screen.getByText(`${limit} / ${limit} attachments`)).toBeTruthy();
      expect(screen.getByRole("alert").textContent).toContain("Skipped 2 extra images");
      fireEvent.change(picker, { target: { files: [valid()] } });
      expect(mocks.create).toHaveBeenCalledTimes(1);
      expect(screen.getByRole("alert").textContent).toContain("Skipped 1 extra image");
      fireEvent.click(screen.getByRole("button", { name: /^Remove screenshot 1 of/ }));
      expect(screen.getByText(`${limit - 1} / ${limit} attachments`)).toBeTruthy();
      mocks.create.mockReturnValueOnce("blob:replacement");
      fireEvent.change(picker, { target: { files: [valid()] } });
      expect(mocks.create).toHaveBeenCalledTimes(2);
      expect(screen.getByText(`${limit} / ${limit} attachments`)).toBeTruthy();
    },
  );

  it("shares the note attachment count across rapid paste batches", () => {
    mocks.store.noteForm = { open: true, id: "existing" };
    mocks.store.notes = [
      {
        id: "existing",
        title: "Note",
        platform: "other",
        body: "",
        links: [],
        images: Array.from({ length: 11 }, (_, index) => `https://storage.example/${index}`),
        reminder: false,
        status: "toapply",
        pinned: false,
        createdAt: 0,
      },
    ];
    render(<NoteForm />);
    act(() => {
      fireEvent.paste(document, { clipboardData: { files: [valid(), valid()] } });
      fireEvent.paste(document, { clipboardData: { files: [valid(), valid()] } });
    });
    expect(mocks.create).toHaveBeenCalledTimes(1);
    expect(screen.getByText("12 / 12 attachments")).toBeTruthy();
    expect(mocks.toast).toHaveBeenCalledWith("Image pasted", "neutral");
    expect(mocks.toast).not.toHaveBeenCalledWith("2 images pasted", "neutral");
  });

  it.each(["note", "application"])(
    "creates previews only for valid files in the %s picker",
    async (kind) => {
      render(kind === "note" ? <NoteForm /> : <ApplicationForm />);
      if (kind === "application") {
        const form = screen.getByRole("dialog").querySelector("form")!;
        for (let step = 0; step < 3; step++) fireEvent.submit(form);
        await screen.findByLabelText(/Notes/);
      }
      const files = [unsupported(), valid(), oversized()];
      fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files } });
      expect(mocks.create).toHaveBeenCalledTimes(1);
      expect(mocks.create).toHaveBeenCalledWith(files[1]);
      const message = await screen.findByRole("alert");
      expect(message.textContent).toContain("unsupported.svg");
      expect(message.textContent).toContain("oversized.jpg");
    },
  );

  it("validates dropped files and keeps the valid portion of the selection", () => {
    render(<NoteForm />);
    const file = valid();
    const picker = document.querySelector('input[type="file"]')!;
    const dropzone = picker.nextElementSibling!;
    fireEvent.drop(dropzone, { dataTransfer: { files: [oversized(), file] } });
    expect(mocks.create).toHaveBeenCalledTimes(1);
    expect(mocks.create).toHaveBeenCalledWith(file);
    expect(screen.getByRole("alert").textContent).toContain("larger than 5 MB");
  });

  it("does not announce a successful paste when every pasted file was rejected", () => {
    render(<NoteForm />);
    fireEvent.paste(document, { clipboardData: { files: [unsupported(), oversized()] } });
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.toast).not.toHaveBeenCalledWith("Image pasted", "neutral");
    expect(screen.getByRole("alert").textContent).toContain("unsupported.svg");
  });

  it("quick capture saves only valid pasted files and reports the rejected ones", async () => {
    render(<Notes />);
    const file = valid();
    await act(async () => {
      fireEvent.paste(screen.getByRole("textbox", { name: "Quick capture" }), {
        clipboardData: { files: [unsupported(), file, oversized()] },
      });
    });
    expect(mocks.create).toHaveBeenCalledTimes(1);
    expect(mocks.create).toHaveBeenCalledWith(file);
    expect(mocks.add).toHaveBeenCalledWith(expect.objectContaining({ images: ["blob:valid"] }));
    expect(mocks.toast).toHaveBeenCalledWith(expect.stringContaining("unsupported.svg"), "danger");
    expect(mocks.revoke).toHaveBeenCalledWith("blob:valid");
  });

  it("quick capture rejects an invalid-only paste without creating previews or notes", async () => {
    render(<Notes />);
    await act(async () => {
      fireEvent.paste(screen.getByRole("textbox", { name: "Quick capture" }), {
        clipboardData: { files: [oversized()] },
      });
    });
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.add).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(expect.stringContaining("larger than 5 MB"), "danger");
  });
});

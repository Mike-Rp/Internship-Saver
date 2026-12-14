// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Notes from "./Notes";

const mocks = vi.hoisted(() => ({ store: {} as Record<string, unknown>, add: vi.fn() }));
vi.mock("../lib/store", () => ({ useStore: () => mocks.store,
  useIsMobile: () => false, originFrom: () => undefined }));
beforeEach(() => {
  vi.clearAllMocks();
  mocks.add.mockResolvedValue("new-note");
  window.matchMedia = vi.fn().mockReturnValue({ matches: false,
    addEventListener: vi.fn(), removeEventListener: vi.fn() });
  mocks.store = { notes: [], saving: false, addNote: mocks.add,
    toast: vi.fn(), openNoteForm: vi.fn(), deleteNote: vi.fn() };
});
afterEach(cleanup);

it("creates a short text note with default capture metadata and clears only after success", async () => {
  render(<Notes />);
  const input = screen.getByRole("textbox", { name: "Quick capture" });
  fireEvent.change(input, { target: { value: "  Research Example company  " } });
  await act(async () => { fireEvent.keyDown(input, { key: "Enter" }); });
  expect(mocks.add).toHaveBeenCalledExactlyOnceWith({
    title: "Research Example company", platform: "other", body: "", links: [], images: [],
    reminder: false, status: "toapply", pinned: false,
  });
  expect(input).toHaveProperty("value", "");
  expect(mocks.store.toast).toHaveBeenCalledWith("Note saved");
});

it("keeps the full text when the quick-capture title needs shortening", async () => {
  const text = "Research the engineering internship opportunities at Example company before applying";
  render(<Notes />);
  fireEvent.change(screen.getByRole("textbox", { name: "Quick capture" }), { target: { value: text } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Save" })); });
  const saved = mocks.add.mock.calls[0][0];
  expect(saved.body).toBe(text);
  expect(saved.title.endsWith("…")).toBe(true);
  expect(saved.title.length).toBeLessThanOrEqual(64);
  expect(text.startsWith(saved.title.slice(0, -1))).toBe(true);
});

it("normalizes captured job links while preserving query strings and fragments", async () => {
  render(<Notes />);
  const input = screen.getByRole("textbox", { name: "Quick capture" });
  fireEvent.change(input, { target: { value: "linkedin.com/jobs/react-intern?ref=school#apply" } });
  await act(async () => { fireEvent.keyDown(input, { key: "Enter" }); });
  expect(mocks.add).toHaveBeenCalledWith(expect.objectContaining({
    platform: "linkedin", title: "React Intern · LinkedIn", body: "",
    links: [expect.objectContaining({ url: "https://linkedin.com/jobs/react-intern?ref=school#apply" })],
  }));
  expect(mocks.store.toast).toHaveBeenCalledWith("Link saved");
});

it("captures unsafe schemes as plain text rather than creating executable links", async () => {
  render(<Notes />);
  const input = screen.getByRole("textbox", { name: "Quick capture" });
  fireEvent.change(input, { target: { value: "javascript:alert(1)" } });
  await act(async () => { fireEvent.keyDown(input, { key: "Enter" }); });
  expect(mocks.add).toHaveBeenCalledWith(expect.objectContaining({
    title: "javascript:alert(1)", platform: "other", links: [],
  }));
});

it("does not create whitespace-only captures", () => {
  render(<Notes />);
  const input = screen.getByRole("textbox", { name: "Quick capture" });
  fireEvent.change(input, { target: { value: "   " } });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(mocks.add).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
});

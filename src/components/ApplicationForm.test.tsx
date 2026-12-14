// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SEED } from "../lib/data";
import ApplicationForm from "./ApplicationForm";

const mocks = vi.hoisted(() => ({ store: {} as Record<string, unknown>, add: vi.fn(), update: vi.fn() }));
vi.mock("../lib/store", () => ({ useStore: () => mocks.store, useIsMobile: () => false }));
beforeEach(() => {
  vi.clearAllMocks();
  mocks.add.mockResolvedValue(false);
  mocks.update.mockResolvedValue(false);
  window.matchMedia = vi.fn().mockReturnValue({ matches: false,
    addEventListener: vi.fn(), removeEventListener: vi.fn() });
  HTMLElement.prototype.scrollTo = vi.fn();
  mocks.store = { form: { open: true, id: null }, apps: [], saving: false,
    closeForm: vi.fn(), addApp: mocks.add, updateApp: mocks.update, toast: vi.fn() };
});
afterEach(cleanup);
const formElement = () => screen.getByRole("dialog").querySelector("form")!;

it("blocks advancing an incomplete role and focuses the first invalid field", () => {
  render(<ApplicationForm />);
  fireEvent.submit(formElement());
  expect(screen.getAllByRole("alert")).toHaveLength(2);
  expect(document.activeElement).toBe(screen.getByLabelText("Company name"));
  expect(screen.getByText("Step 1 of 5")).toBeTruthy();
  expect(mocks.add).not.toHaveBeenCalled();
});

it("revalidates required fields when an existing record opens directly on Review", async () => {
  mocks.store.form = { open: true, id: "existing" };
  mocks.store.apps = [{ ...SEED[0], id: "existing", company: "", images: [] }];
  render(<ApplicationForm />);
  expect(screen.getByText("Step 5 of 5")).toBeTruthy();
  fireEvent.submit(formElement());
  expect((await screen.findByRole("alert")).textContent).toContain("Add the company name.");
  expect(screen.getByText("Step 1 of 5")).toBeTruthy();
  expect(mocks.update).not.toHaveBeenCalled();
});

it.each(["email", "other"] as const)("saves only contact fields relevant to the %s channel", async (platform) => {
  mocks.store.form = { open: true, id: null, prefill: {
    company: "Example", role: "Intern", platform, contactEmail: "hr@example.com",
    link: "https://example.com/jobs?source=school#apply", rejectionReason: "Old feedback",
  } };
  render(<ApplicationForm />);
  for (let step = 0; step < 4; step++) fireEvent.submit(formElement());
  await act(async () => { fireEvent.submit(formElement()); });
  expect(mocks.add).toHaveBeenCalledWith(expect.objectContaining({
    contactEmail: platform === "email" ? "hr@example.com" : undefined,
    link: platform === "email" ? undefined : "https://example.com/jobs?source=school#apply",
    rejectionReason: undefined,
  }), undefined);
});

it("protects an edited application from discard and retains it when editing resumes", () => {
  render(<ApplicationForm />);
  fireEvent.change(screen.getByLabelText("Company name"), { target: { value: "Unsaved company" } });
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  const confirm = screen.getByRole("dialog", { name: "Discard this application?" });
  expect(mocks.store.closeForm).not.toHaveBeenCalled();
  fireEvent.click(within(confirm).getByRole("button", { name: "Keep editing" }));
  expect(screen.getByLabelText("Company name")).toHaveProperty("value", "Unsaved company");
  expect(mocks.add).not.toHaveBeenCalled();
});

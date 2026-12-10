// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SEED } from "../lib/data";
import ApplicationDetail from "./ApplicationDetail";
import ApplicationForm from "./ApplicationForm";

const mocks = vi.hoisted(() => ({ store: {} as Record<string, unknown>, addApp: vi.fn() }));
vi.mock("../lib/store", () => ({
  useStore: () => mocks.store,
  useIsMobile: () => false,
  originFrom: () => undefined,
}));
beforeEach(() => {
  vi.clearAllMocks();
  mocks.addApp.mockResolvedValue(false);
  window.matchMedia = vi
    .fn()
    .mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() });
  HTMLElement.prototype.scrollTo = vi.fn();
  mocks.store = {
    apps: [],
    saving: false,
    closeForm: vi.fn(),
    closeDetail: vi.fn(),
    toast: vi.fn(),
    addApp: mocks.addApp,
  };
});
afterEach(cleanup);

describe("job link validation and navigation", () => {
  it("saves a complete job URL without losing its port, query, fragment or encoding", async () => {
    const link =
      "https://jobs.example.com:8443/React%20Native?role=intern&source=email#apply%20now";
    mocks.store.form = {
      open: true,
      id: null,
      prefill: { company: "Company", role: "Intern", platform: "other", link },
    };
    render(<ApplicationForm />);
    const form = screen.getByRole("dialog").querySelector("form")!;
    for (let step = 0; step < 5; step++) fireEvent.submit(form);
    await waitFor(() => expect(mocks.addApp).toHaveBeenCalledTimes(1));
    expect(mocks.addApp.mock.calls[0][0].link).toBe(link);
  });

  it.each(["javascript:alert(1)", "mailto:hr@example.com"])(
    "blocks %s in a job-link field",
    async (link) => {
      mocks.store.form = {
        open: true,
        id: null,
        prefill: { company: "Company", role: "Intern", platform: "other", link },
      };
      render(<ApplicationForm />);
      const form = screen.getByRole("dialog").querySelector("form")!;
      for (let attempt = 0; attempt < 5; attempt++) fireEvent.submit(form);
      expect(await screen.findByText("Enter a valid HTTP or HTTPS job link.")).toBeTruthy();
      expect(mocks.addApp).not.toHaveBeenCalled();
    },
  );

  it.each([
    [
      "HTTPS://EXAMPLE.COM:8443/jobs?q=web%20intern#apply",
      "https://example.com:8443/jobs?q=web%20intern#apply",
    ],
    ["example.com?role=intern#apply", "https://example.com/?role=intern#apply"],
    ["javascript:alert(1)", null],
    ["data:text/html,unsafe", null],
  ])("only renders a safe normalized job destination for %s", (link, expected) => {
    mocks.store.apps = [{ ...SEED[0], images: [], link }];
    mocks.store.detail = { open: true, id: SEED[0].id };
    render(<ApplicationDetail />);
    const anchors = screen.queryAllByRole("link");
    if (expected) {
      expect(anchors).toHaveLength(1);
      expect(anchors[0].getAttribute("href")).toBe(expected);
    } else expect(anchors).toHaveLength(0);
  });
});

// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import LegalLinks from "./LegalLinks";

const mocks = vi.hoisted(() => ({ mobile: false }));
vi.mock("../lib/store", () => ({ useIsMobile: () => mocks.mobile, useStore: () => ({}) }));
beforeEach(() => {
  window.matchMedia = vi
    .fn()
    .mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() });
});
afterEach(cleanup);

it.each([false, true])(
  "opens the correct public notices and restores trigger focus (mobile=%s)",
  async (mobile) => {
    mocks.mobile = mobile;
    render(<LegalLinks />);
    expect(screen.queryByRole("dialog")).toBeNull();
    const terms = screen.getByRole("button", { name: "Terms" });
    terms.focus();
    fireEvent.click(terms);
    const notice = screen.getByRole("dialog", { name: "Terms of use" });
    expect(within(notice).getByRole("heading", { name: "Your personal workspace" })).toBeTruthy();
    expect(
      within(notice)
        .getByRole("link", { name: "contact@mail.respiciomikhail.site" })
        .getAttribute("href"),
    ).toBe("mailto:contact@mail.respiciomikhail.site");
    expect(document.body.hasAttribute("data-dialog-scroll-locked")).toBe(true);
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.activeElement).toBe(terms);
    expect(document.body.hasAttribute("data-dialog-scroll-locked")).toBe(false);

    const privacy = screen.getByRole("button", { name: "Privacy" });
    privacy.focus();
    fireEvent.click(privacy);
    const policy = screen.getByRole("dialog", { name: "Privacy notice" });
    expect(within(policy).getByRole("heading", { name: "Retention and deletion" })).toBeTruthy();
    expect(within(policy).getByText(/its uploaded files may remain/)).toBeTruthy();
    fireEvent.click(within(policy).getByRole("button", { name: "Close legal notice" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.activeElement).toBe(privacy);
  },
);

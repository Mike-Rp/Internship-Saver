// @vitest-environment jsdom
import { StrictMode, useState } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ConfirmDialog, Surface } from "./ui";
import DatePicker from "./DatePicker";
import Lightbox from "./Lightbox";

const device = vi.hoisted(() => ({ mobile: false }));
vi.mock("../lib/store", () => ({ useIsMobile: () => device.mobile, useStore: () => ({}) }));

beforeEach(() => {
  device.mobile = false;
  window.matchMedia = vi
    .fn()
    .mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() });
  window.scrollTo = vi.fn();
  document.body.style.overflow = "auto";
});
afterEach(() => {
  cleanup();
  expect(document.body.style.overflow).toBe("auto");
  expect(document.body.hasAttribute("data-dialog-scroll-locked")).toBe(false);
  document.body.style.overflow = "";
});

function Basic({ panel = false, empty = false }: { panel?: boolean; empty?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open editor</button>
      <button>Outside</button>
      <Surface open={open} onClose={() => setOpen(false)} label="Editor" panel={panel}>
        {empty ? (
          <p>Nothing to edit</p>
        ) : (
          <>
            <button disabled>Disabled</button>
            <button hidden>Hidden</button>
            <div style={{ display: "none" }}>
              <button>CSS hidden</button>
            </div>
            <input aria-label="First field" />
            <button onClick={() => setOpen(false)}>Close editor</button>
            <input aria-label="Not a tab stop" tabIndex={-1} />
          </>
        )}
      </Surface>
    </>
  );
}

function openEditor() {
  const trigger = screen.getByRole("button", { name: "Open editor" });
  trigger.focus();
  fireEvent.click(trigger);
  return trigger;
}

function Nested({
  initialChild = false,
  childZ = 80,
  removeParent = false,
}: {
  initialChild?: boolean;
  childZ?: number;
  removeParent?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [child, setChild] = useState(initialChild);
  const [index, setIndex] = useState<number | null>(null);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open editor</button>
      <Surface open={open && !removeParent} onClose={() => setOpen(false)} label="Editor">
        <button onClick={() => setChild(true)}>Open confirmation</button>
        <label htmlFor="nested-date">Reminder date</label>
        <DatePicker id="nested-date" value="2026-12-09" onChange={() => {}} />
        <button onClick={() => setIndex(0)}>Open screenshot</button>
        {childZ === 80 ? (
          <ConfirmDialog
            open={open && child}
            title="Discard draft?"
            body="Unsaved changes will be lost."
            cancelLabel="Keep editing"
            confirmLabel="Discard"
            onCancel={() => setChild(false)}
            onConfirm={() => setChild(false)}
          />
        ) : (
          <Surface
            open={open && child}
            onClose={() => setChild(false)}
            label="Nested dialog"
            z={childZ}
          >
            <button onClick={() => setChild(false)}>Close nested</button>
          </Surface>
        )}
      </Surface>
      <Lightbox
        images={["https://example.com/one.png", "https://example.com/two.png"]}
        index={index}
        onChange={setIndex}
      />
    </>
  );
}

function ScrollStack({
  first = true,
  second = true,
  viewer = true,
}: {
  first?: boolean;
  second?: boolean;
  viewer?: boolean;
}) {
  return (
    <>
      <Surface open={first} label="First dialog" onClose={() => {}} z={60}>
        <button>First control</button>
      </Surface>
      <Surface open={second} label="Second dialog" onClose={() => {}} z={70}>
        <button>Second control</button>
      </Surface>
      <Lightbox
        images={["https://example.com/one.png"]}
        index={viewer ? 0 : null}
        onChange={() => {}}
      />
    </>
  );
}

describe("shared modal focus", () => {
  it.each([
    ["first", "second", "viewer"],
    ["first", "viewer", "second"],
    ["second", "first", "viewer"],
    ["second", "viewer", "first"],
    ["viewer", "first", "second"],
    ["viewer", "second", "first"],
  ] as const)(
    "locks overlapping dialogs and viewers until the final close: %s, %s, %s",
    (...order) => {
      const state = { first: true, second: true, viewer: true };
      const view = render(<ScrollStack {...state} />);
      expect(document.body.hasAttribute("data-dialog-scroll-locked")).toBe(true);
      order.forEach((key, index) => {
        state[key] = false;
        view.rerender(<ScrollStack {...state} />);
        expect(document.body.hasAttribute("data-dialog-scroll-locked")).toBe(index < 2);
        expect(document.body.style.overflow).toBe("auto");
      });
    },
  );

  it("cleans up all scroll locks when an overlapping modal tree unmounts in Strict Mode", () => {
    const view = render(
      <StrictMode>
        <ScrollStack />
      </StrictMode>,
    );
    expect(document.body.hasAttribute("data-dialog-scroll-locked")).toBe(true);
    view.unmount();
    expect(document.body.hasAttribute("data-dialog-scroll-locked")).toBe(false);
    expect(document.body.style.overflow).toBe("auto");
  });

  it.each(["modal", "panel", "mobile"])(
    "moves focus inside, wraps Tab both ways and restores the trigger for a %s",
    (variant) => {
      device.mobile = variant === "mobile";
      render(<Basic panel={variant === "panel"} />);
      const trigger = openEditor();
      const first = screen.getByRole("textbox", { name: "First field" });
      const last = screen.getByRole("button", { name: "Close editor" });
      expect(document.activeElement).toBe(first);
      fireEvent.keyDown(first, { key: "Tab", shiftKey: true });
      expect(document.activeElement).toBe(last);
      fireEvent.keyDown(last, { key: "Tab" });
      expect(document.activeElement).toBe(first);
      screen.getByRole("button", { name: "Outside" }).focus();
      expect(document.activeElement).toBe(first);
      fireEvent.click(last);
      expect(document.activeElement).toBe(trigger);
      expect(screen.queryByRole("dialog")).toBeNull();
    },
  );

  it("focuses the dialog itself when no controls are available", () => {
    render(<Basic empty />);
    const trigger = openEditor();
    const dialog = screen.getByRole("dialog", { name: "Editor" });
    expect(document.activeElement).toBe(dialog);
    fireEvent.keyDown(dialog, { key: "Tab" });
    expect(document.activeElement).toBe(dialog);
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(document.activeElement).toBe(trigger);
  });

  it("keeps only the top confirmation active and returns focus one layer at a time", () => {
    render(<Nested />);
    const outerTrigger = openEditor();
    const parent = screen.getByRole("dialog", { name: "Editor" });
    const trigger = screen.getByRole("button", { name: "Open confirmation" });
    trigger.focus();
    fireEvent.click(trigger);
    const confirm = screen.getByRole("dialog", { name: "Discard draft?" });
    const cancel = within(confirm).getByRole("button", { name: "Keep editing" });
    expect(document.activeElement).toBe(cancel);
    expect(parent.hasAttribute("inert")).toBe(true);
    expect(parent.getAttribute("aria-hidden")).toBe("true");
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    fireEvent.keyDown(cancel, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(within(confirm).getByRole("button", { name: "Discard" }));
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(document.activeElement).toBe(trigger);
    expect(parent.hasAttribute("inert")).toBe(false);
    expect(document.body.hasAttribute("data-dialog-scroll-locked")).toBe(true);
    fireEvent.keyDown(trigger, { key: "Escape", repeat: true });
    expect(screen.getByRole("dialog", { name: "Editor" })).toBeTruthy();
    fireEvent.keyDown(trigger, { key: "Escape" });
    expect(document.activeElement).toBe(outerTrigger);
  });

  it("handles simultaneously opened, equal-priority nested dialogs", () => {
    render(<Nested initialChild childZ={60} />);
    const trigger = openEditor();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Close nested" }));
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(screen.getByRole("dialog", { name: "Editor" }).contains(document.activeElement)).toBe(
      true,
    );
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(document.activeElement).toBe(trigger);
  });

  it("lets a portaled calendar own focus without closing its parent", () => {
    render(<Nested />);
    openEditor();
    const date = screen.getByRole("button", { name: "Reminder date" });
    date.focus();
    fireEvent.click(date);
    const calendar = screen.getByRole("dialog", { name: "Choose date" });
    expect(calendar.contains(document.activeElement)).toBe(true);
    const today = within(calendar).getByRole("button", { name: "Today" });
    today.focus();
    fireEvent.keyDown(today, { key: "Tab" });
    expect(document.activeElement).toBe(
      within(calendar).getByRole("button", { name: "Previous month" }),
    );
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(document.activeElement).toBe(date);
    expect(screen.getByRole("dialog", { name: "Editor" })).toBeTruthy();
  });

  it("traps lightbox focus, retains image keys, and restores the screenshot trigger", () => {
    render(<Nested />);
    openEditor();
    const screenshot = screen.getByRole("button", { name: "Open screenshot" });
    screenshot.focus();
    fireEvent.click(screenshot);
    const viewer = screen.getByRole("dialog", { name: "Image viewer" });
    expect(viewer.contains(document.activeElement)).toBe(true);
    const last = within(viewer).getByRole("button", { name: "Next image" });
    last.focus();
    fireEvent.keyDown(last, { key: "Tab" });
    expect(document.activeElement).toBe(within(viewer).getByRole("button", { name: "Zoom in" }));
    fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
    expect(screen.getByRole("img", { name: "Image 2 of 2" })).toBeTruthy();
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(document.activeElement).toBe(screenshot);
    expect(screen.getByRole("dialog", { name: "Editor" })).toBeTruthy();
  });

  it("keeps the remaining modal locked and restores a connected trigger when its parent closes first", () => {
    const view = render(<Nested />);
    const trigger = openEditor();
    const screenshot = screen.getByRole("button", { name: "Open screenshot" });
    screenshot.focus();
    fireEvent.click(screenshot);
    view.rerender(<Nested removeParent />);
    const viewer = screen.getByRole("dialog", { name: "Image viewer" });
    expect(viewer.contains(document.activeElement)).toBe(true);
    expect(document.body.hasAttribute("data-dialog-scroll-locked")).toBe(true);
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(document.activeElement).toBe(trigger);
    expect(document.body.style.overflow).toBe("auto");
  });

  it("survives Strict Mode effect cleanup and restores focus when closed", () => {
    render(
      <StrictMode>
        <Basic />
      </StrictMode>,
    );
    const trigger = openEditor();
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(document.activeElement).toBe(trigger);
    expect(document.body.style.overflow).toBe("auto");
    trigger.focus();
    expect(document.activeElement).toBe(trigger);
  });

  it("registers the new dialog element when switching between desktop and mobile", () => {
    const view = render(<Basic />);
    const trigger = openEditor();
    device.mobile = true;
    view.rerender(<Basic />);
    expect(screen.getByRole("dialog", { name: "Editor" }).contains(document.activeElement)).toBe(
      true,
    );
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(document.activeElement).toBe(trigger);
  });
});

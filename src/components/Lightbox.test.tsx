// @vitest-environment jsdom
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Lightbox from "./Lightbox";
import { Surface } from "./ui";

vi.mock("../lib/store", () => ({ useIsMobile: () => false, useStore: () => ({}) }));
const images = [
  "https://example.com/one.png",
  "https://example.com/two.png",
  "https://example.com/three.png",
];
beforeEach(() => {
  window.matchMedia = vi
    .fn()
    .mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() });
  window.scrollTo = vi.fn();
});
afterEach(cleanup);

function Gallery({ files = images }: { files?: string[] }) {
  const [index, setIndex] = useState<number | null>(null);
  return (
    <>
      <button onClick={() => setIndex(0)}>Open screenshot</button>
      <Lightbox images={files} index={index} onChange={setIndex} />
    </>
  );
}
function open() {
  const trigger = screen.getByRole("button", { name: "Open screenshot" });
  trigger.focus();
  fireEvent.click(trigger);
  return trigger;
}
function expectPosition(position: number, total = 3) {
  const status = screen.getByRole("status");
  expect(status.textContent).toContain(`Image ${position} of ${total}`);
  expect(status.getAttribute("aria-live")).toBe("polite");
  expect(status.getAttribute("aria-atomic")).toBe("true");
  return status;
}

describe("image viewer focus and announcements", () => {
  it("focuses Close and describes both the initial image position and keyboard controls", () => {
    render(<Gallery />);
    open();
    const viewer = screen.getByRole("dialog", { name: "Image viewer" });
    const close = screen.getByRole("button", { name: "Close image" });
    expect(document.activeElement).toBe(close);
    expect(close.getAttribute("aria-keyshortcuts")).toBe("Escape");
    const position = expectPosition(1);
    expect(screen.getAllByRole("status")).toHaveLength(1);
    const descriptions = viewer
      .getAttribute("aria-describedby")!
      .split(" ")
      .map((id) => document.getElementById(id)!);
    expect(descriptions).toContain(position);
    expect(descriptions.map((node) => node.textContent).join(" ")).toContain(
      "Left and Right arrow keys",
    );
  });

  it("announces arrow navigation and wraparound without moving focus from its control", () => {
    render(<Gallery />);
    open();
    const next = screen.getByRole("button", { name: "Next image" });
    next.focus();
    const status = expectPosition(1);
    for (const position of [2, 3, 1]) {
      fireEvent.keyDown(next, { key: "ArrowRight" });
      expect(expectPosition(position)).toBe(status);
      expect(document.activeElement).toBe(next);
    }
    fireEvent.keyDown(next, { key: "ArrowLeft" });
    expectPosition(3);
    expect(document.activeElement).toBe(next);
    fireEvent.keyDown(next, { key: "Tab" });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Zoom in" }));
  });

  it("keeps previous and next buttons working with position announcements", () => {
    render(<Gallery />);
    open();
    fireEvent.click(screen.getByRole("button", { name: "Next image" }));
    expectPosition(2);
    fireEvent.click(screen.getByRole("button", { name: "Previous image" }));
    expectPosition(1);
  });

  it("recovers focus when zoom removes the focused navigation control", () => {
    render(<Gallery />);
    open();
    screen.getByRole("button", { name: "Next image" }).focus();
    fireEvent.doubleClick(screen.getByRole("img", { name: "Image 1 of 3" }));
    expect(screen.queryByRole("button", { name: "Next image" })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Close image" }));
    expect(screen.getByRole("button", { name: "Zoom out" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    expectPosition(1);
    fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
    expectPosition(2);
    expect(screen.getByRole("button", { name: "Zoom in" }).getAttribute("aria-pressed")).toBe(
      "false",
    );
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Close image" }));
  });

  it("recovers focus if the gallery shrinks and a focused navigation control disappears", () => {
    const view = render(<Gallery />);
    const trigger = open();
    screen.getByRole("button", { name: "Next image" }).focus();
    view.rerender(<Gallery files={images.slice(0, 1)} />);
    expectPosition(1, 1);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Close image" }));
    fireEvent.keyDown(document.activeElement!, { key: "ArrowLeft" });
    expectPosition(1, 1);
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(document.activeElement).toBe(trigger);
  });

  it("leaves modified arrow shortcuts alone", () => {
    render(<Gallery />);
    open();
    for (const modifier of ["altKey", "ctrlKey", "metaKey"]) {
      expect(
        fireEvent.keyDown(document.activeElement!, { key: "ArrowRight", [modifier]: true }),
      ).toBe(true);
      expectPosition(1);
    }
  });

  it("does not expose navigation or take focus for an empty gallery", () => {
    render(<Gallery files={[]} />);
    const trigger = open();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("uses Escape to close only the viewer and restores its trigger inside the parent dialog", () => {
    const closeParent = vi.fn();
    render(
      <Surface open label="Application details" onClose={closeParent}>
        <Gallery />
      </Surface>,
    );
    const parent = screen.getByRole("dialog", { name: "Application details" });
    const trigger = open();
    expect(parent.hasAttribute("inert")).toBe(true);
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Image viewer" })).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByRole("dialog", { name: "Application details" })).toBe(parent);
    expect(document.activeElement).toBe(trigger);
    expect(closeParent).not.toHaveBeenCalled();
    expect(document.body.hasAttribute("data-dialog-scroll-locked")).toBe(true);
  });
});

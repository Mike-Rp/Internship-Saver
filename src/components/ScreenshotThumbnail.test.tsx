// @vitest-environment jsdom
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ScreenshotThumbnail from "./ScreenshotThumbnail";

afterEach(cleanup);

function Gallery({ initial }: { initial: string[] }) {
  const [images, setImages] = useState(initial);
  return (
    <div>
      <button type="button" data-screenshot-upload>
        Upload screenshots
      </button>
      <div>
        {images.map((src, index) => (
          <ScreenshotThumbnail
            key={src}
            src={src}
            position={index + 1}
            total={images.length}
            context="My note"
            onOpen={vi.fn()}
            onRemove={() => setImages((current) => current.filter((image) => image !== src))}
          />
        ))}
      </div>
    </div>
  );
}

describe("accessible screenshot controls", () => {
  it("gives separate open and remove buttons contextual names", () => {
    const onOpen = vi.fn(),
      onRemove = vi.fn();
    render(
      <ScreenshotThumbnail
        src="image.png"
        position={2}
        total={3}
        context="My application"
        onOpen={onOpen}
        onRemove={onRemove}
      />,
    );
    const open = screen.getByRole("button", { name: "Open screenshot 2 of 3 for My application" });
    const remove = screen.getByRole("button", {
      name: "Remove screenshot 2 of 3 for My application",
    });
    expect(open.getAttribute("type")).toBe("button");
    expect(remove.getAttribute("type")).toBe("button");
    expect(open.getAttribute("aria-haspopup")).toBe("dialog");
    expect(open.contains(remove)).toBe(false);
    open.focus();
    expect(document.activeElement).toBe(open);
    fireEvent.click(open, { detail: 0 });
    expect(onOpen).toHaveBeenCalledTimes(1);
    remove.focus();
    fireEvent.click(remove, { detail: 0 });
    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("keeps focus styling inside clipped thumbnails and provides 44px control sizing", () => {
    render(
      <ScreenshotThumbnail
        src="image.png"
        position={1}
        total={1}
        context="My note"
        onOpen={vi.fn()}
        onRemove={vi.fn()}
      />,
    );
    const [open, remove] = screen.getAllByRole("button");
    for (const control of [open, remove]) {
      expect(control.classList.contains("focus-visible:ring-inset")).toBe(true);
      expect(control.classList.contains("focus-visible:ring-accent")).toBe(true);
    }
    expect(open.classList.contains("min-h-11")).toBe(true);
    expect(open.classList.contains("min-w-11")).toBe(true);
    expect(remove.classList.contains("size-11")).toBe(true);
  });

  it("disables opening a loading preview without disabling removal", () => {
    const onOpen = vi.fn(),
      onRemove = vi.fn();
    render(
      <ScreenshotThumbnail
        src="image.png"
        position={1}
        total={1}
        context="My note"
        loading
        onOpen={onOpen}
        onRemove={onRemove}
      />,
    );
    const open = screen.getByRole("button", { name: /^Open screenshot/ });
    expect(open).toHaveProperty("disabled", true);
    expect(open.getAttribute("aria-busy")).toBe("true");
    fireEvent.click(open);
    expect(onOpen).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /^Remove screenshot/ }));
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it("moves focus to a remaining screenshot after removal", () => {
    render(<Gallery initial={["one.png", "two.png"]} />);
    fireEvent.click(screen.getByRole("button", { name: "Remove screenshot 1 of 2 for My note" }));
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Open screenshot 1 of 1 for My note" }),
    );
  });

  it("moves focus back to Upload when the last screenshot is removed", () => {
    render(<Gallery initial={["one.png"]} />);
    fireEvent.click(screen.getByRole("button", { name: "Remove screenshot 1 of 1 for My note" }));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Upload screenshots" }));
  });

  it("does not expose remove actions in a read-only gallery", () => {
    render(
      <ScreenshotThumbnail
        src="image.png"
        position={1}
        total={1}
        context="My application"
        onOpen={vi.fn()}
      />,
    );
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /^Remove screenshot/ })).toBeNull();
  });
});

// @vitest-environment jsdom
import { fireEvent, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { todayIso } from "../lib/data";
import DatePicker from "./DatePicker";

afterEach(cleanup);
function setup(extra: Partial<React.ComponentProps<typeof DatePicker>> = {}) {
  const onChange = vi.fn();
  render(
    <>
      <label htmlFor="test-date">Follow-up reminder</label>
      <DatePicker id="test-date" value="2026-12-09" onChange={onChange} {...extra} />
      <button>Outside</button>
    </>,
  );
  const trigger = screen.getByRole("button", { name: "Follow-up reminder" });
  fireEvent.click(trigger);
  return { onChange, trigger };
}

describe("themed date picker", () => {
  it.each([
    ["2024-02-28", "ArrowRight", "2024-02-29", "February 2024"],
    ["2024-02-29", "ArrowRight", "2024-03-01", "March 2024"],
    ["2026-12-31", "ArrowRight", "2027-01-01", "January 2027"],
    ["2027-01-01", "ArrowLeft", "2026-12-31", "December 2026"],
  ])("navigates calendar boundaries from %s without choosing a date", (value, key, next, month) => {
    const { onChange } = setup({ value });
    fireEvent.keyDown(document.activeElement!, { key });
    expect(document.activeElement?.getAttribute("data-date")).toBe(next);
    expect(screen.getByText(month)).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(document.activeElement!);
    expect(onChange).toHaveBeenCalledExactlyOnceWith(next);
  });

  it("clamps initial focus to the minimum and prevents backward navigation", () => {
    const { onChange } = setup({ value: "2026-11-01", min: "2026-12-09" });
    expect(document.activeElement?.getAttribute("data-date")).toBe("2026-12-09");
    expect((screen.getByRole("button", { name: "Previous month" }) as HTMLButtonElement).disabled)
      .toBe(true);
    fireEvent.keyDown(document.activeElement!, { key: "ArrowLeft" });
    fireEvent.keyDown(document.activeElement!, { key: "PageUp" });
    expect(document.activeElement?.getAttribute("data-date")).toBe("2026-12-09");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("moves Home and End to the same calendar week", () => {
    setup();
    fireEvent.keyDown(document.activeElement!, { key: "Home" });
    expect(document.activeElement?.getAttribute("data-date")).toBe("2026-12-06");
    fireEvent.keyDown(document.activeElement!, { key: "End" });
    expect(document.activeElement?.getAttribute("data-date")).toBe("2026-12-12");
  });
  it("selects a local calendar date and restores focus to the field", () => {
    const { onChange, trigger } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Saturday, December 12, 2026" }));
    expect(onChange).toHaveBeenCalledWith("2026-12-12");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("blocks future application dates and out-of-bounds keyboard navigation", () => {
    setup({ max: "2026-12-09" });
    expect(
      (screen.getByRole("button", { name: "Thursday, December 10, 2026" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect((screen.getByRole("button", { name: "Next month" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    const day = screen.getByRole("button", { name: "Wednesday, December 9, 2026" });
    fireEvent.keyDown(day, { key: "ArrowRight" });
    expect(document.activeElement).toBe(day);
    fireEvent.keyDown(day, { key: "PageDown" });
    expect(screen.getByText("December 2026")).toBeTruthy();
  });

  it("supports clearing optional dates", () => {
    const { onChange } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(onChange).toHaveBeenCalledWith("");
  });

  it("does not offer clearing a required application date", () => {
    setup({ allowClear: false });
    expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
  });

  it("selects today's local date", () => {
    const { onChange } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Today" }));
    expect(onChange).toHaveBeenCalledWith(todayIso());
  });

  it("closes only the calendar when Escape is pressed", () => {
    const { trigger } = setup();
    const sheetEscape = vi.fn();
    window.addEventListener("keydown", sheetEscape);
    try {
      fireEvent.keyDown(document.activeElement!, { key: "Escape" });
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(sheetEscape).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(trigger);
    } finally {
      window.removeEventListener("keydown", sheetEscape);
    }
  });

  it("moves focus between days with arrow keys and traps Tab within the popup", () => {
    setup();
    fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
    expect(document.activeElement?.getAttribute("data-date")).toBe("2026-12-10");
    const last = screen.getByRole("button", { name: "Today" });
    last.focus();
    fireEvent.keyDown(last, { key: "Tab" });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Previous month" }));
  });

  it("dismisses when the user clicks outside", () => {
    setup();
    fireEvent.pointerDown(screen.getByRole("button", { name: "Outside" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import SelectMenu from "./SelectMenu";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
function setup() {
  const onChange = vi.fn();
  render(
    <>
      <SelectMenu
        label="Filter by status"
        value="all"
        onChange={onChange}
        options={[
          { value: "all", label: "All statuses", count: 3 },
          { value: "applied", label: "Applied", count: 2 },
          { value: "codeAssessment", label: "Code assessment", count: 1 },
        ]}
      />
      <button>Outside</button>
    </>,
  );
  const trigger = screen.getByRole("combobox");
  return { trigger, onChange };
}

describe("themed select menu", () => {
  it("wraps keyboard navigation while exposing a real active descendant", () => {
    const { trigger, onChange } = setup();
    fireEvent.keyDown(trigger, { key: "Home" });
    const active = () => document.getElementById(trigger.getAttribute("aria-activedescendant")!);
    expect(active()?.textContent).toContain("All statuses");
    expect(trigger.getAttribute("aria-controls")).toBe(screen.getByRole("listbox").id);
    fireEvent.keyDown(trigger, { key: "ArrowUp" });
    expect(active()?.textContent).toContain("Code assessment");
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    expect(active()?.textContent).toContain("All statuses");
    fireEvent.keyDown(trigger, { key: "End" });
    fireEvent.keyDown(trigger, { key: "Home" });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.keyDown(trigger, { key: " " });
    expect(onChange).toHaveBeenCalledExactlyOnceWith("all");
    expect(trigger.hasAttribute("aria-activedescendant")).toBe(false);
  });

  it("expires typeahead and ignores modified shortcut keys", () => {
    const now = vi.spyOn(Date, "now").mockReturnValue(1000);
    const { trigger, onChange } = setup();
    fireEvent.keyDown(trigger, { key: "c", ctrlKey: true });
    fireEvent.keyDown(trigger, { key: "c", metaKey: true });
    fireEvent.keyDown(trigger, { key: "c", altKey: true });
    expect(screen.queryByRole("listbox")).toBeNull();
    fireEvent.keyDown(trigger, { key: "c" });
    fireEvent.keyDown(trigger, { key: "o" });
    expect(document.getElementById(trigger.getAttribute("aria-activedescendant")!)?.textContent)
      .toContain("Code assessment");
    now.mockReturnValue(2000);
    fireEvent.keyDown(trigger, { key: "a" });
    fireEvent.keyDown(trigger, { key: "p" });
    fireEvent.keyDown(trigger, { key: "Enter" });
    expect(onChange).toHaveBeenCalledExactlyOnceWith("applied");
  });
  it("opens an accessible menu with the selected option and counts", () => {
    const { trigger } = setup();
    fireEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("listbox", { name: "Filter by status" })).toBeTruthy();
    expect(screen.getByRole("option", { selected: true }).textContent).toContain("All statuses");
    expect(screen.getByRole("option", { name: /^Code assessment/ }).textContent).toContain("1");
  });

  it("selects a status, closes the menu, and restores trigger focus", () => {
    const { trigger, onChange } = setup();
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("option", { name: /^Code assessment/ }));
    expect(onChange).toHaveBeenCalledWith("codeAssessment");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("supports arrows, End, and Enter without changing selection before confirmation", () => {
    const { trigger, onChange } = setup();
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.keyDown(trigger, { key: "End" });
    fireEvent.keyDown(trigger, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith("codeAssessment");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("supports typing a status name", () => {
    const { trigger, onChange } = setup();
    fireEvent.keyDown(trigger, { key: "c" });
    fireEvent.keyDown(trigger, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith("codeAssessment");
  });

  it("dismisses on Escape, Tab, and outside clicks without changing the selected filter", () => {
    const { trigger, onChange } = setup();
    fireEvent.click(trigger);
    fireEvent.keyDown(trigger, { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
    fireEvent.click(trigger);
    fireEvent.keyDown(trigger, { key: "Tab" });
    expect(screen.queryByRole("listbox")).toBeNull();
    fireEvent.click(trigger);
    fireEvent.pointerDown(screen.getByRole("button", { name: "Outside" }));
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });
});

// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { acquireBodyScrollLock } from "./bodyScrollLock";

const attribute = "data-dialog-scroll-locked";
let releases: (() => void)[];
function acquire() {
  const release = acquireBodyScrollLock();
  releases.push(release);
  return release;
}
beforeEach(() => {
  releases = [];
  document.body.style.overflow = "auto";
});
afterEach(() => {
  releases.forEach((release) => release());
  document.body.removeAttribute(attribute);
  document.body.removeAttribute("style");
});

describe("shared page scroll lock", () => {
  it.each([
    [0, 1, 2],
    [0, 2, 1],
    [1, 0, 2],
    [1, 2, 0],
    [2, 0, 1],
    [2, 1, 0],
  ])("remains locked until the last of three owners releases it: %s, %s, %s", (...order) => {
    const owners = [acquire(), acquire(), acquire()];
    order.forEach((index, step) => {
      expect(document.body.hasAttribute(attribute)).toBe(true);
      owners[index]();
      expect(document.body.hasAttribute(attribute)).toBe(step < 2);
    });
    expect(document.body.style.overflow).toBe("auto");
  });

  it("does not count a repeated release as another dialog closing", () => {
    const first = acquire();
    const second = acquire();
    first();
    first();
    expect(document.body.hasAttribute(attribute)).toBe(true);
    second();
    expect(document.body.hasAttribute(attribute)).toBe(false);
  });

  it("preserves overflow changes made while dialogs are open instead of restoring an old snapshot", () => {
    const first = acquire();
    document.body.style.overflow = "clip";
    const second = acquire();
    first();
    expect(document.body.hasAttribute(attribute)).toBe(true);
    expect(document.body.style.overflow).toBe("clip");
    second();
    expect(document.body.style.overflow).toBe("clip");
    expect(document.body.hasAttribute(attribute)).toBe(false);
  });

  it.each(["", "hidden", "scroll", "clip"])(
    "leaves the initial inline overflow %j unchanged",
    (overflow) => {
      document.body.style.overflow = overflow;
      const release = acquire();
      expect(document.body.style.overflow).toBe(overflow);
      release();
      expect(document.body.style.overflow).toBe(overflow);
      expect(document.body.hasAttribute(attribute)).toBe(false);
    },
  );

  it("leaves separate overflow axes, priorities and other styles untouched", () => {
    document.body.style.setProperty("overflow-x", "clip", "important");
    document.body.style.setProperty("overflow-y", "auto");
    const release = acquire();
    document.body.style.setProperty("overflow-y", "scroll");
    document.body.style.color = "red";
    const latestStyle = document.body.getAttribute("style");
    release();
    expect(document.body.getAttribute("style")).toBe(latestStyle);
    expect(document.body.style.getPropertyPriority("overflow-x")).toBe("important");
  });

  it("does not remove a pre-existing lock it did not create", () => {
    document.body.setAttribute(attribute, "");
    const release = acquire();
    release();
    expect(document.body.hasAttribute(attribute)).toBe(true);
  });

  it("starts a fresh ownership cycle after all previous locks are released", () => {
    const oldRelease = acquire();
    oldRelease();
    document.body.style.overflow = "scroll";
    const currentRelease = acquire();
    oldRelease();
    expect(document.body.hasAttribute(attribute)).toBe(true);
    currentRelease();
    expect(document.body.hasAttribute(attribute)).toBe(false);
    expect(document.body.style.overflow).toBe("scroll");
  });
});

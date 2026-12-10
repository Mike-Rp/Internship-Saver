// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import WorkspaceSkeleton from "./WorkspaceSkeleton";

const preference = vi.hoisted(() => ({ reducedMotion: false as boolean | null }));
vi.mock("motion/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("motion/react")>()),
  useReducedMotion: () => preference.reducedMotion,
}));

beforeEach(() => {
  preference.reducedMotion = false;
});
afterEach(cleanup);

describe("workspace loading skeleton", () => {
  it("announces loading once outside the busy decorative region", () => {
    render(<WorkspaceSkeleton />);
    const announcement = screen.getByRole("status");
    const content = screen.getByRole("region", { name: "Workspace loading" });
    expect(announcement.textContent).toBe("Loading your workspace…");
    expect(announcement.getAttribute("aria-live")).toBe("polite");
    expect(announcement.getAttribute("aria-atomic")).toBe("true");
    expect(announcement.closest('[aria-busy="true"]')).toBeNull();
    expect(content.getAttribute("aria-busy")).toBe("true");
    expect(content.firstElementChild?.getAttribute("aria-hidden")).toBe("true");
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("renders a static skeleton for reduced motion", () => {
    preference.reducedMotion = true;
    const view = render(<WorkspaceSkeleton />);
    expect(view.container.querySelector('[class*="animate-pulse"]')).toBeNull();
    expect(screen.getByRole("status").textContent).toBe("Loading your workspace…");
    expect(screen.getByRole("region", { name: "Workspace loading" })).toBeTruthy();
  });

  it("avoids animation until the motion preference is known", () => {
    preference.reducedMotion = null;
    const view = render(<WorkspaceSkeleton />);
    expect(view.container.querySelector('[class*="animate-pulse"]')).toBeNull();
  });

  it("fits inside the existing page shell without duplicating navigation", () => {
    const view = render(
      <main>
        <WorkspaceSkeleton embedded />
      </main>,
    );
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(screen.getByRole("status").textContent).toBe("Loading page…");
    expect(screen.getByRole("region", { name: "Page loading" }).getAttribute("aria-busy")).toBe(
      "true",
    );
    expect(view.container.querySelector("svg")).toBeNull();
    expect(view.container.querySelector('[class*="fixed"]')).toBeNull();
  });
});

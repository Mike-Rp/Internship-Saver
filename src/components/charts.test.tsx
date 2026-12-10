// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PLATFORM_META, SEED, type Application, type Platform } from "../lib/data";
import { PlatformBars } from "./charts";

vi.mock("motion/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("motion/react")>()),
  useInView: () => true,
}));

beforeEach(() => {
  window.matchMedia = vi
    .fn()
    .mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() });
});
afterEach(cleanup);

function application(platform: Platform, index: number): Application {
  return { ...SEED[0], id: `platform-${index}`, platform };
}

describe("platform chart", () => {
  it("counts every record exactly once, including Other and Saved records", () => {
    const platforms: Platform[] = [
      "jobstreet",
      "linkedin",
      "facebook",
      "email",
      "other",
      "other",
      "linkedin",
      "email",
    ];
    const apps = platforms.map(application);
    apps[4].status = "saved";
    render(<PlatformBars apps={apps} />);
    const list = screen.getByRole("list", { name: "Applications by platform" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(5);
    for (const [platform, count, percent] of [
      ["jobstreet", 1, 13],
      ["linkedin", 2, 25],
      ["facebook", 1, 13],
      ["email", 2, 25],
      ["other", 2, 25],
    ] as const) {
      const item = within(list).getByRole("listitem", {
        name: `${PLATFORM_META[platform].label}: ${count} ${count === 1 ? "application" : "applications"} (${percent}%)`,
      });
      expect(within(item).getByText(String(count))).toBeTruthy();
      expect(within(item).getByText(`${percent}%`)).toBeTruthy();
    }
  });

  it("shows readable zero counts and no invented bars for unused platforms", () => {
    render(<PlatformBars apps={[application("other", 0)]} />);
    expect(screen.getByRole("listitem", { name: "Other: 1 application (100%)" })).toBeTruthy();
    const zero = screen.getByRole("listitem", { name: "JobStreet: 0 applications (0%)" });
    expect(within(zero).getByText("0")).toBeTruthy();
    expect(within(zero).getByText("0%")).toBeTruthy();
    expect(zero.querySelector('[style="height: 0px;"]')).toBeTruthy();
  });

  it("explains a completely empty chart without treating missing data as measured percentages", () => {
    const view = render(<PlatformBars apps={[]} />);
    expect(screen.getByText(/No applications yet/)).toBeTruthy();
    for (const label of Object.values(PLATFORM_META).map((meta) => meta.label)) {
      const item = screen.getByRole("listitem", { name: `${label}: 0 applications; no data yet` });
      expect(within(item).getByText("0")).toBeTruthy();
      expect(within(item).getByText("—")).toBeTruthy();
    }
    expect(screen.queryByText(/\d+%/)).toBeNull();
    expect(view.container.querySelector('[class*="bg-accent"]')).toBeNull();
  });

  it("updates counts when records change and returns to the empty state after deletion", () => {
    const view = render(<PlatformBars apps={[]} />);
    view.rerender(<PlatformBars apps={[application("other", 0), application("email", 1)]} />);
    expect(screen.queryByText(/No applications yet/)).toBeNull();
    expect(screen.getByRole("listitem", { name: "Other: 1 application (50%)" })).toBeTruthy();
    expect(screen.getByRole("listitem", { name: "Email: 1 application (50%)" })).toBeTruthy();
    view.rerender(<PlatformBars apps={[]} />);
    expect(screen.getByText(/No applications yet/)).toBeTruthy();
    expect(
      screen.getByRole("listitem", { name: "Other: 0 applications; no data yet" }),
    ).toBeTruthy();
  });
});

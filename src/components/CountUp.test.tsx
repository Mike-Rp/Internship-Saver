// @vitest-environment jsdom
import { act, cleanup, render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CountUp, useCountUp } from "./charts";

const mocks = vi.hoisted(() => ({ visible: true, animate: vi.fn(),
  update: (_value: number) => {}, stops: [] as Array<ReturnType<typeof vi.fn>> }));
vi.mock("motion/react", async (original) => ({
  ...await original<typeof import("motion/react")>(),
  useInView: () => mocks.visible, animate: mocks.animate,
}));
beforeEach(() => {
  vi.clearAllMocks();
  mocks.visible = true;
  mocks.stops = [];
  mocks.animate.mockImplementation((_from: number, _to: number, options: { onUpdate: (value: number) => void }) => {
    mocks.update = options.onUpdate;
    const stop = vi.fn();
    mocks.stops.push(stop);
    return { stop };
  });
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false })));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("shows the final formatted value immediately for reduced motion without scheduling animation", () => {
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: true })));
  render(<CountUp value={12.5} decimals={1} suffix="%" />);
  expect(screen.getByText("12.5%")).toBeTruthy();
  expect(mocks.animate).not.toHaveBeenCalled();
});

it("waits for visibility before animating and formats progress updates", () => {
  mocks.visible = false;
  const { result, rerender } = renderHook(() => useCountUp(20, { decimals: 2 }));
  expect(result.current.text).toBe("0.00");
  expect(mocks.animate).not.toHaveBeenCalled();
  mocks.visible = true;
  rerender();
  expect(mocks.animate).toHaveBeenCalledWith(0, 20, expect.any(Object));
  act(() => mocks.update(12.345));
  expect(result.current.text).toBe("12.35");
});

it("stops the previous animation on target changes and releases the current one on unmount", () => {
  const { rerender, unmount } = renderHook(({ target }) => useCountUp(target, { delay: 0.2, duration: 0.8 }),
    { initialProps: { target: 10 } });
  expect(mocks.animate).toHaveBeenLastCalledWith(0, 10, expect.objectContaining({ delay: 0.2, duration: 0.8 }));
  rerender({ target: 30 });
  expect(mocks.stops[0]).toHaveBeenCalledTimes(1);
  expect(mocks.stops[1]).not.toHaveBeenCalled();
  unmount();
  expect(mocks.stops[1]).toHaveBeenCalledTimes(1);
});

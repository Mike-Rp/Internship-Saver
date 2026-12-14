// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { StrictMode, type PropsWithChildren } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import useImagePreviews from "./useImagePreviews";

beforeEach(() => {
  let sequence = 0;
  vi.stubGlobal("URL", {
    createObjectURL: vi.fn(() => `blob:preview-${++sequence}`),
    revokeObjectURL: vi.fn(),
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("keeps previews alive while open and releases each one when closed", () => {
  const file = new File(["image"], "shot.png", { type: "image/png" });
  const { result, rerender, unmount } = renderHook(
    ({ open }) => useImagePreviews(open), { initialProps: { open: true } },
  );
  const create = result.current;
  act(() => { create(file); create(file); });
  rerender({ open: true });
  expect(result.current).toBe(create);
  expect(URL.revokeObjectURL).not.toHaveBeenCalled();
  rerender({ open: false });
  expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2);
  expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:preview-1");
  expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:preview-2");
  unmount();
  expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2);
});

it("cleans up reopened sessions independently, including Strict Mode unmounts", () => {
  const wrapper = ({ children }: PropsWithChildren) => <StrictMode>{children}</StrictMode>;
  const { result, rerender, unmount } = renderHook(
    ({ open }) => useImagePreviews(open), { initialProps: { open: true }, wrapper },
  );
  const file = new File(["image"], "shot.png", { type: "image/png" });
  act(() => { result.current(file); });
  rerender({ open: false });
  rerender({ open: true });
  act(() => { result.current(file); });
  unmount();
  expect(vi.mocked(URL.revokeObjectURL).mock.calls).toEqual([
    ["blob:preview-1"], ["blob:preview-2"],
  ]);
});

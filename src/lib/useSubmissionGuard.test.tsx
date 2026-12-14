// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import useSubmissionGuard from "./useSubmissionGuard";

afterEach(cleanup);

it("locks before rendering pending state and releases default guards after success", async () => {
  const { result } = renderHook(() => useSubmissionGuard());
  let finish!: (value: boolean) => void;
  const submit = vi.fn(() => new Promise<boolean>((resolve) => { finish = resolve; }));
  let first!: Promise<boolean>;
  await act(async () => {
    first = result.current.run(submit);
    expect(result.current.isLocked()).toBe(true);
    expect(await result.current.run(submit)).toBe(false);
  });
  expect(result.current.pending).toBe(true);
  expect(submit).toHaveBeenCalledTimes(1);
  await act(async () => { finish(true); expect(await first).toBe(true); });
  expect(result.current.pending).toBe(false);
  expect(result.current.isLocked()).toBe(false);
  await act(async () => { expect(await result.current.run(async () => true)).toBe(true); });
});

it("holds successful form submissions until a new form session resets the guard", async () => {
  const { result, rerender } = renderHook(() => useSubmissionGuard(true));
  const submit = vi.fn(async () => true);
  await act(async () => { expect(await result.current.run(submit)).toBe(true); });
  rerender();
  expect(result.current.pending).toBe(false);
  expect(result.current.isLocked()).toBe(true);
  await act(async () => { expect(await result.current.run(submit)).toBe(false); });
  expect(submit).toHaveBeenCalledTimes(1);
  act(() => result.current.reset());
  await act(async () => { expect(await result.current.run(submit)).toBe(true); });
  expect(submit).toHaveBeenCalledTimes(2);
});

it.each([false, true])("releases failed guards even when holdAfterSuccess=%s", async (hold) => {
  const { result } = renderHook(() => useSubmissionGuard(hold));
  const error = new Error("synchronous submission failure");
  await act(async () => {
    await expect(result.current.run(() => { throw error; })).rejects.toBe(error);
  });
  expect(result.current.pending).toBe(false);
  expect(result.current.isLocked()).toBe(false);
  await act(async () => { expect(await result.current.run(async () => false)).toBe(false); });
  expect(result.current.isLocked()).toBe(false);
  await act(async () => { expect(await result.current.run(async () => true)).toBe(true); });
});

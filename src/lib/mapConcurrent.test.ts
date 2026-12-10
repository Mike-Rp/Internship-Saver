import { expect, it, vi } from "vitest";
import mapConcurrent from "./mapConcurrent";
it("bounds concurrency and keeps input order", async () => {
  let active = 0,
    peak = 0;
  const result = await mapConcurrent([3, 1, 2, 4], 2, async (value) => {
    active++;
    peak = Math.max(peak, active);
    await Promise.resolve();
    active--;
    return value * 2;
  });
  expect(peak).toBe(2);
  expect(result).toEqual([6, 2, 4, 8]);
});
it("propagates failures and does not start the rest of a failed batch", async () => {
  const map = vi.fn(async () => {
    throw new Error("offline");
  });
  await expect(mapConcurrent([1, 2, 3, 4], 2, map)).rejects.toThrow("offline");
  expect(map).toHaveBeenCalledTimes(2);
  expect(await mapConcurrent([], 4, map)).toEqual([]);
});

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

it.each([0, -1, 1.5, NaN, Infinity, -Infinity])(
  "rejects invalid concurrency %s before starting work",
  async (limit) => {
    const map = vi.fn(async (value: number) => value);
    await expect(mapConcurrent([1], limit, map)).rejects.toBeInstanceOf(RangeError);
    expect(map).not.toHaveBeenCalled();
  },
);

it("preserves positions when workers finish in reverse order", async () => {
  const input = Object.freeze(["first", "second", "third"]);
  const complete: Array<() => void> = [];
  const result = mapConcurrent(input, 3, (value, index) =>
    new Promise<string>((resolve) => {
      complete[index] = () => resolve(`${index}:${value}`);
    }),
  );
  complete[2]();
  complete[1]();
  complete[0]();
  await expect(result).resolves.toEqual(["0:first", "1:second", "2:third"]);
  expect(input).toEqual(["first", "second", "third"]);
});

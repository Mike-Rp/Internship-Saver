/** Preserve input order while limiting simultaneous asynchronous work. */
export default async function mapConcurrent<T, R>(
  values: readonly T[],
  limit: number,
  map: (value: T, index: number) => Promise<R>,
): Promise<R[]> {
  if (!Number.isInteger(limit) || limit < 1)
    throw new RangeError("Concurrency must be a positive integer.");
  const result = new Array<R>(values.length);
  let cursor = 0,
    failed = false;
  await Promise.all(
    Array.from({ length: Math.min(limit, values.length) }, async () => {
      while (!failed && cursor < values.length) {
        const index = cursor++;
        try {
          result[index] = await map(values[index], index);
        } catch (error) {
          failed = true;
          throw error;
        }
      }
    }),
  );
  return result;
}

/** 잰 값의 중간값. 못 잰 회차(null)는 빼고, 잰 값이 없으면 null이다. */
export function median(runs: (number | null)[]): number | null {
  const values = runs.filter((run) => run !== null).sort((a, b) => a - b);
  if (values.length === 0) return null;
  const middle = Math.floor(values.length / 2);
  return values.length % 2 === 1
    ? values[middle]
    : (values[middle - 1] + values[middle]) / 2;
}

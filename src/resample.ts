// How much the results could move with a different small sample. The ranges cover only that:
// not synthetic data, one labeler, or real traffic being different.
import type { Dataset } from "./dataset";
import type { Interval } from "./metrics";

export const RESAMPLES = 2000;
/**
 * Opus saves no reviews in 4.6% of resamples (62/65 to the 65th power), just under the 5% cut-off
 * for the top of a 90% range. So with 2,000 draws about 1 seed in 5 gives a break-even range with
 * no upper end. Seed 1 lands on the side that the exact 4.6% does.
 */
export const SEED = 1;

/** Draws clean and defective items separately, with replacement, keeping both counts fixed. */
export function resample(data: Dataset, count = RESAMPLES, seed = SEED): Dataset[] {
  const random = mulberry32(seed);
  const draw = <T>(from: T[]): T[] => from.map(() => from[Math.floor(random() * from.length)]!);
  const clean = data.items.filter((i) => i.defect === null);
  const defective = data.items.filter((i) => i.defect !== null);
  return Array.from({ length: count }, () => ({ ...data, items: [...draw(clean), ...draw(defective)] }));
}

/** The middle 90% of the values. Infinity is a legal value and sorts last. */
export function range90(values: number[]): Interval {
  if (values.length === 0) throw new Error("range90: no values");
  const sorted = [...values].sort((a, b) => (a === b ? 0 : a - b));
  const at = (p: number) => sorted[Math.ceil(p * sorted.length) - 1]!;
  return { lower: at(0.05), upper: at(0.95) };
}

/** A small, well-known seeded generator, so every run gives the same ranges. */
function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

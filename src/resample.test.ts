import { describe, expect, it } from "vitest";
import { loadDataset } from "./load";
import { range90, resample } from "./resample";

const data = loadDataset();

describe("resample", () => {
  it("draws clean and defective items separately, so every sample keeps 65 and 29", () => {
    const samples = resample(data, 50);
    expect(samples).toHaveLength(50);
    for (const { items } of samples) {
      expect(items.filter((i) => i.defect === null)).toHaveLength(65);
      expect(items.filter((i) => i.defect !== null)).toHaveLength(29);
    }
  });

  it("the same seed gives the same samples, and another seed doesn't", () => {
    const ids = (seed?: number) => resample(data, 3, seed).map((d) => d.items.map((i) => i.id));
    expect(ids()).toEqual(ids());
    expect(ids(1)).not.toEqual(ids(2));
  });

  it("draws with replacement and reaches every item", () => {
    const samples = resample(data, 200);
    expect(new Set(samples[0]!.items.map((i) => i.id)).size).toBeLessThan(94);
    expect(new Set(samples.flatMap((d) => d.items.map((i) => i.id))).size).toBe(94);
  });
});

describe("range90", () => {
  it("keeps the middle 90%", () => {
    const values = Array.from({ length: 100 }, (_, i) => 100 - i);
    expect(range90(values)).toEqual({ lower: 5, upper: 95 });
  });
  it("sorts Infinity last", () => {
    expect(range90([Infinity, 1, Infinity, 2])).toEqual({ lower: 1, upper: Infinity });
  });
  it("refuses an empty list", () => {
    expect(() => range90([])).toThrow();
  });
});

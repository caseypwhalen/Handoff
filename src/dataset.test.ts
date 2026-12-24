import { describe, expect, it } from "vitest";
import { buildDataset, isFlagged, type Dataset } from "./dataset";
import { loadDataset, readSourceFiles } from "./load";

const { items, judgeCostPerItem } = loadDataset();

describe("the scored items", () => {
  it("94 items: 65 clean, 14 critical, 11 major, 4 minor", () => {
    const count = (defect: string | null) => items.filter((i) => i.defect === defect).length;
    expect(items).toHaveLength(94);
    expect([count(null), count("critical"), count("major"), count("minor")]).toEqual([65, 14, 11, 4]);
  });

  it("dev-009 is the only review verdict, and it counts as flagged", () => {
    const review = items.filter((i) => i.haiku.item === "review" || i.opus.item === "review");
    expect(review.map((i) => i.id)).toEqual(["dev-009"]);
    expect(isFlagged(review[0]!.haiku)).toBe(true);
    expect(review[0]!.opus.item).toBe("pass");
  });

  it("both judges miss the same two defects, and all six calls passed them", () => {
    const missedBy = (judge: "haiku" | "opus") =>
      items.filter((i) => i.defect !== null && !isFlagged(i[judge])).map((i) => i.id);
    expect(missedBy("haiku")).toEqual(["dev-008", "dev-032"]);
    expect(missedBy("opus")).toEqual(["dev-008", "dev-032"]);

    const files = readSourceFiles();
    const calls = [files.haiku.runs, files.opus.runs]
      .flatMap((text) => text.trim().split("\n").map((line) => JSON.parse(line)))
      .filter((j) => j.itemId === "dev-008" || j.itemId === "dev-032");
    expect(calls).toHaveLength(12);
    for (const call of calls) expect(Object.values(call.results)).toEqual(Array(5).fill("pass"));
  });

  it("judge cost per item is the three-run total over all 98 items; Opus costs 32 times more", () => {
    expect(judgeCostPerItem.haiku).toBeCloseTo((0.085432 + 0.086125 + 0.08612) / 98, 10);
    expect(judgeCostPerItem.opus).toBeCloseTo((2.76308 + 2.74326 + 2.74812) / 98, 10);
    expect(judgeCostPerItem.opus / judgeCostPerItem.haiku).toBeCloseTo(32, 0);
  });
});

// In the real data every adjudicated severity already matches the label, so only a changed
// row can show which of the two is used.
it("an adjudicated result replaces the original label", () => {
  const files = readSourceFiles();
  const rows = files.adjudication.trim().split("\n").map((line) => JSON.parse(line));
  const row = rows.find((r) => r.itemId === "dev-008");
  row.finalResults = Object.fromEntries(Object.keys(row.finalResults).map((c) => [c, "pass"]));
  row.finalSeverity = null;
  const adjudication = rows.map((r) => JSON.stringify(r)).join("\n");

  const truth = (d: Dataset) => d.items.find((i) => i.id === "dev-008")!.defect;
  expect(truth(buildDataset({ ...files, adjudication: "" }))).toBe("major");
  expect(truth(buildDataset({ ...files, adjudication }))).toBeNull();
});

describe("buildDataset refuses broken inputs", () => {
  const files = readSourceFiles();
  const dropFirstLine = (text: string) => text.slice(text.indexOf("\n") + 1);
  const repeatFirstLine = (text: string) => text.slice(0, text.indexOf("\n") + 1) + text;

  it("a missing label", () => {
    expect(() => buildDataset({ ...files, labels: dropFirstLine(files.labels) })).toThrow(/labels: ids differ/);
  });
  it("a repeated item", () => {
    expect(() => buildDataset({ ...files, items: repeatFirstLine(files.items) })).toThrow(/appears twice/);
  });
  it("a missing judge call", () => {
    const haiku = { ...files.haiku, runs: dropFirstLine(files.haiku.runs) };
    expect(() => buildDataset({ ...files, haiku })).toThrow(/expected 3 runs, got 2/);
  });
  it("calls and costs from different judges", () => {
    const haiku = { ...files.haiku, meta: files.opus.meta };
    expect(() => buildDataset({ ...files, haiku })).toThrow(/mix runIds/);
  });
  it("a row from another split", () => {
    const items = files.items.replace('"split":"dev"', '"split":"other"');
    expect(() => buildDataset({ ...files, items })).toThrow(/items line 1/);
  });
});

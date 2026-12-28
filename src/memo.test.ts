// MEMO.md is written by hand. This checks that the numbers it quotes are still the model's.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { criticalCeiling, DEFAULT_INPUTS, modelPolicy } from "./costs";
import { isFlagged } from "./dataset";
import { pct, usd } from "./format";
import { loadDataset } from "./load";
import { wilson } from "./metrics";
import { policyById } from "./policies";
import { range90, resample } from "./resample";

const memo = readFileSync(new URL("../MEMO.md", import.meta.url), "utf8");
const data = loadDataset();
const cascade = policyById("cascade");
const model = (id: Parameters<typeof policyById>[0], inputs = DEFAULT_INPUTS) => modelPolicy(data, policyById(id), inputs);

it("quotes the model's costs, reviews and shipped defects", () => {
  const { reviews, shipped, cost } = model("cascade");
  const [low, high] = Object.values(range90(resample(data).map((d) => modelPolicy(d, cascade, DEFAULT_INPUTS).cost.total)));
  expect(memo).toContain(`${usd(cost.total)} per 1,000 replies (90% range of ${usd(low!)}–${usd(high!)})`);
  expect(memo).toContain(`about ${reviews.toFixed(0)} human reviews`);
  expect(memo).toContain(`an estimated ${shipped.major.toFixed(1)} major defects`);
  expect(memo).toContain(`Reviewing everything costs ${usd(model("review_everything").cost.total)}.`);
  expect(memo).toContain(`At 90% detection, the cascade costs ${usd(model("cascade", { ...DEFAULT_INPUTS, catchRate: 0.9 }).cost.total)}.`);
  expect(memo).toContain(`from ${reviews.toFixed(0)} to ${model("haiku_topic_rule").reviews.toFixed(0)} per 1,000 replies`);
});

it("quotes what the judges did in the sample", () => {
  const clean = data.items.filter((i) => !i.defect);
  expect(clean.filter((i) => isFlagged(i.haiku) && !isFlagged(i.opus))).toHaveLength(3);
  expect(memo).toContain("just three clean replies that Opus cleared");
  expect(memo).toContain(`Opus cost ${(data.judgeCostPerItem.opus / data.judgeCostPerItem.haiku).toFixed(0)} times as much as Haiku`);
  const { seen, missed, missRate } = criticalCeiling(data, cascade, DEFAULT_INPUTS);
  expect(missed).toBe(0);
  expect(memo).toContain(`flagged all ${seen} critical defects in the study`);
  expect(memo).toContain(`extends to about ${pct(missRate)}`);
});

it("quotes the evidence needed for a critical miss rate below 1%", () => {
  const upper = (n: number) => wilson(0, n)!.upper;
  expect(upper(380)).toBeGreaterThan(0.01);
  expect(upper(381)).toBeLessThan(0.01);

  // 10,000 replies in a 30-day month, with nothing sent to a human, is every critical defect that arrives.
  const arriving = model("ship_everything", { ...DEFAULT_INPUTS, auditRate: 0 }).shipped.critical * 10;
  const byDay30 = Math.round(arriving);
  expect(memo).toContain(`about ${byDay30} by Day 30 (${(upper(byDay30) * 100).toFixed(1)}% upper bound) and 381 around Day ${Math.round((381 / arriving) * 30)}`);

  expect(Math.round(arriving * 0.01 * (1 - DEFAULT_INPUTS.auditRate))).toBe(2);
  expect(memo).toContain("roughly two critical defects could reach customers each month");
});

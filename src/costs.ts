// What each policy costs and what it ships, as expected values. Nothing here is a random draw.
import type { Dataset, ScoredItem } from "./dataset";
import { wilson } from "./metrics";
import type { Policy } from "./policies";
import type { Severity } from "./schema";

export type Inputs = {
  /** Share of items that are defective. */
  defectRate: number;
  /** USD per human review. */
  reviewCost: number;
  /** USD per shipped defect. */
  defectCost: Record<Severity, number>;
  /** Share of the items a policy would ship that a human checks before release. */
  auditRate: number;
  /** Share of reviewed defects the reviewer catches. 1 is an assumption, not a measurement. */
  catchRate: number;
};

/** Illustrative values, not measurements. */
export const DEFAULT_INPUTS: Inputs = {
  defectRate: 0.05,
  reviewCost: 2,
  defectCost: { critical: 200, major: 25, minor: 2 },
  auditRate: 0.05,
  catchRate: 1,
};

/** Results are per this many items. */
export const VOLUME = 1000;

export type Outcome = {
  reviews: number;
  shipped: Record<Severity, number>;
  /** USD. */
  cost: { review: number; judge: number; shipped: number; total: number };
};

/**
 * Reweights the scored items to the chosen defect rate, keeping the mix of defects and topics.
 * A reviewer who misses a defect ships it, including on items the judge flagged.
 */
export function modelPolicy(data: Dataset, policy: Policy, inputs: Inputs): Outcome {
  const weight = itemWeights(data, inputs.defectRate);
  const shipped = { critical: 0, major: 0, minor: 0 };
  let reviews = 0;
  let judge = 0;
  for (const item of data.items) {
    const w = weight(item);
    const reviewed = policy.sendsToHuman(item) ? 1 : inputs.auditRate;
    reviews += w * reviewed;
    for (const name of policy.judgesRun(item)) judge += w * data.judgeCostPerItem[name];
    if (item.defect) shipped[item.defect] += w * (1 - reviewed * inputs.catchRate);
  }
  const review = reviews * inputs.reviewCost;
  const shippedCost =
    shipped.critical * inputs.defectCost.critical +
    shipped.major * inputs.defectCost.major +
    shipped.minor * inputs.defectCost.minor;
  return { reviews, shipped, cost: { review, judge, shipped: shippedCost, total: review + judge + shippedCost } };
}

/**
 * The cost per review at which `policy` and `baseline` cost the same. Above it, `policy` is
 * cheaper. Infinity when `policy` saves no reviews, so no review cost makes it worthwhile.
 */
export function breakEvenReviewCost(data: Dataset, policy: Policy, baseline: Policy, inputs: Inputs): number {
  const a = modelPolicy(data, policy, inputs);
  const b = modelPolicy(data, baseline, inputs);
  const reviewsSaved = b.reviews - a.reviews;
  // Weights are fractions, so equal review counts can differ by rounding error.
  if (reviewsSaved < 1e-9) return Infinity;
  return (a.cost.judge + a.cost.shipped - b.cost.judge - b.cost.shipped) / reviewsSaved;
}

/**
 * The cost of a shipped major defect at which `policy` and `baseline` cost the same. Above it,
 * `policy` is cheaper. Infinity when `policy` ships no fewer majors.
 */
export function breakEvenMajorCost(data: Dataset, policy: Policy, baseline: Policy, inputs: Inputs): number {
  const free = { ...inputs, defectCost: { ...inputs.defectCost, major: 0 } };
  const a = modelPolicy(data, policy, free);
  const b = modelPolicy(data, baseline, free);
  const majorsAvoided = b.shipped.major - a.shipped.major;
  if (majorsAvoided < 1e-9) return Infinity;
  return (a.cost.total - b.cost.total) / majorsAvoided;
}

export type CriticalCeiling = {
  /** Critical items in the sample, and how many the policy did not send to a human. */
  seen: number;
  missed: number;
  /** Upper end of the 95% Wilson interval on the miss rate. */
  missRate: number;
  /** Critical defects shipped if the true miss rate were that high, and the USD it adds. */
  shipped: number;
  addedCost: number;
};

/** What would ship if this policy missed critical defects as often as the sample still allows. */
export function criticalCeiling(data: Dataset, policy: Policy, inputs: Inputs): CriticalCeiling {
  const critical = data.items.filter((i) => i.defect === "critical");
  const missed = critical.filter((i) => !policy.sendsToHuman(i)).length;
  const interval = wilson(missed, critical.length);
  if (!interval) throw new Error("criticalCeiling: no critical items");
  const weight = itemWeights(data, inputs.defectRate);
  const arriving = critical.reduce((sum, i) => sum + weight(i), 0);
  const { auditRate, catchRate, defectCost } = inputs;
  const shipped =
    arriving * (interval.upper * (1 - auditRate * catchRate) + (1 - interval.upper) * (1 - catchRate));
  const addedCost = (shipped - modelPolicy(data, policy, inputs).shipped.critical) * defectCost.critical;
  return { seen: critical.length, missed, missRate: interval.upper, shipped, addedCost };
}

/**
 * The cost of a shipped critical defect at which `policy`, missing criticals at its ceiling rate,
 * and `baseline` cost the same. Above it, `baseline` is cheaper. Infinity when `policy` ships no
 * more criticals than `baseline` even then.
 */
export function breakEvenCriticalCost(data: Dataset, policy: Policy, baseline: Policy, inputs: Inputs): number {
  const free = { ...inputs, defectCost: { ...inputs.defectCost, critical: 0 } };
  const a = modelPolicy(data, policy, free);
  const b = modelPolicy(data, baseline, free);
  const extraCriticals = criticalCeiling(data, policy, free).shipped - b.shipped.critical;
  if (extraCriticals < 1e-9) return Infinity;
  return (b.cost.total - a.cost.total) / extraCriticals;
}

/** Each defect stands for d / defects of the volume, and each clean item for (1 - d) / clean. */
function itemWeights(data: Dataset, defectRate: number): (item: ScoredItem) => number {
  const defects = data.items.filter((i) => i.defect !== null).length;
  const clean = data.items.length - defects;
  return (item) => VOLUME * (item.defect !== null ? defectRate / defects : (1 - defectRate) / clean);
}

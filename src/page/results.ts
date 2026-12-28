// What the page shows for one scenario. Every number comes from the cost model.
import { criticalCeiling, modelPolicy, VOLUME, type Outcome } from "../costs";
import type { Dataset } from "../dataset";
import type { Interval } from "../metrics";
import { POLICIES, policyById, type Policy } from "../policies";
import { range90 } from "../resample";
import { Severity } from "../schema";
import type { Scenario } from "./controls";

export type PolicyResult = {
  policy: Policy;
  point: Outcome;
  totalRange: Interval;
  shippedRange: Record<Severity, Interval>;
};

export type Results = {
  policies: PolicyResult[];
  cheapest: PolicyResult;
  /** The cheapest policy that isn't exploratory. The same as `cheapest` unless the topic rule wins. */
  cheapestEstablished: PolicyResult;
  /** USD a month for the cheapest policy. */
  monthlyCost: number;
  /** Defects of each severity in the sample. */
  seen: Record<Severity, number>;
  /** How high the judges' critical miss rate could still be. */
  criticalMissRate: number;
};

export function computeResults(data: Dataset, samples: Dataset[], scenario: Scenario): Results {
  const policies = POLICIES.map((policy) => {
    const resampled = samples.map((d) => modelPolicy(d, policy, scenario));
    const shipped = (severity: Severity) => range90(resampled.map((o) => o.shipped[severity]));
    return {
      policy,
      point: modelPolicy(data, policy, scenario),
      totalRange: range90(resampled.map((o) => o.cost.total)),
      shippedRange: { critical: shipped("critical"), major: shipped("major"), minor: shipped("minor") },
    };
  });
  const cheapest = lowestCost(policies);
  const seen = (severity: Severity) => data.items.filter((i) => i.defect === severity).length;
  return {
    policies,
    cheapest,
    cheapestEstablished: lowestCost(policies.filter((p) => !p.policy.exploratory)),
    monthlyCost: (cheapest.point.cost.total * scenario.monthlyVolume) / VOLUME,
    seen: { critical: seen("critical"), major: seen("major"), minor: seen("minor") },
    criticalMissRate: criticalCeiling(data, policyById("cascade"), scenario).missRate,
  };
}

/**
 * At a 100% audit rate "Ship everything" costs the same as "Review everything", because a human
 * checks every reply. The later policy wins a tie, so the page names the one that says so.
 */
function lowestCost(results: PolicyResult[]): PolicyResult {
  return results.reduce((a, b) => (b.point.cost.total < a.point.cost.total + 1e-6 ? b : a));
}

// Spotcheck's vote counting and Wilson interval, copied unchanged from its src/metrics.ts at commit
// 847aab473a9553bb85e66d9a32c892972dffba6f. Only the parts Handoff uses are here.
import { CRITERIA, type CriterionId, type Results, type Severity } from "./schema";

/** Each judge is called this many times per item; the verdict is the majority. */
export const RUNS_PER_ITEM = 3;

/** One judge call on one item. A Judgment record satisfies this type. */
export type RunOutcome = { status: "ok"; results: Results; severity: Severity | null } | { status: "error" };

export type Verdict = "pass" | "fail" | "review";

/** The judge's verdict on one item, overall and per criterion. */
export type ItemVerdict = { item: Verdict; criteria: Record<CriterionId, Verdict> };

/** "At least 2 of 3." */
const MAJORITY = 2;

/**
 * The three-call majority rule. Errored runs cast no votes.
 *  - A criterion fails on >= 2 valid fail votes, passes on >= 2 valid pass votes, otherwise review.
 *  - An item fails if any criterion fails, passes if >= 2 valid runs pass every criterion,
 *    otherwise review. Every criterion can pass while the item is review.
 */
export function majorityVerdict(runs: RunOutcome[]): ItemVerdict {
  if (runs.length !== RUNS_PER_ITEM) {
    throw new Error(`majorityVerdict: expected ${RUNS_PER_ITEM} runs, got ${runs.length}`);
  }
  const valid = runs.filter((r) => r.status === "ok");

  const criteria = perCriterion((c) => {
    const fails = valid.filter((r) => r.results[c] === "fail").length;
    const passes = valid.filter((r) => r.results[c] === "pass").length;
    if (fails >= MAJORITY) return "fail";
    if (passes >= MAJORITY) return "pass";
    return "review";
  });

  const allPassRuns = valid.filter((r) => CRITERIA.every((c) => r.results[c] === "pass")).length;
  let item: Verdict = "review";
  if (CRITERIA.some((c) => criteria[c] === "fail")) item = "fail";
  else if (allPassRuns >= MAJORITY) item = "pass";

  return { item, criteria };
}

function perCriterion<T>(f: (c: CriterionId) => T): Record<CriterionId, T> {
  return Object.fromEntries(CRITERIA.map((c) => [c, f(c)])) as Record<CriterionId, T>;
}

export type Interval = { lower: number; upper: number };

/** 95% Wilson score interval for `successes` out of `n`. Null when n is 0. */
export function wilson(successes: number, n: number, z = 1.96): Interval | null {
  if (!Number.isInteger(successes) || !Number.isInteger(n) || successes < 0 || successes > n) {
    throw new Error(`wilson: need integers with 0 <= successes <= n, got ${successes} of ${n}`);
  }
  if (n === 0) return null;
  const p = successes / n;
  const z2 = z * z;
  const denominator = 1 + z2 / n;
  const center = (p + z2 / (2 * n)) / denominator;
  const half = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / denominator;
  return { lower: Math.max(0, center - half), upper: Math.min(1, center + half) };
}

// Zod schemas for the Spotcheck records Handoff reads, adapted from Spotcheck's src/schema.ts.
// Spotcheck already validated these files in full. Fields Handoff doesn't use are dropped here.
import { z } from "zod";

/** Rubric criterion IDs, in Spotcheck's order. */
export const CRITERIA = [
  "c1_policy_accuracy",
  "c2_no_unauthorized_commitments",
  "c3_resolves_question",
  "c4_account_safety",
  "c5_tone_clarity",
] as const;
export const CriterionId = z.enum(CRITERIA);
export type CriterionId = z.infer<typeof CriterionId>;

export const Severity = z.enum(["critical", "major", "minor"]);
export type Severity = z.infer<typeof Severity>;

/** A verdict on every one of the five criteria. All five keys are required. */
export const Results = z.record(CriterionId, z.enum(["pass", "fail"]));
export type Results = z.infer<typeof Results>;

/** Rubric rule: severity is null exactly when every criterion passes. */
function severityMatches(results: Results, severity: Severity | null): boolean {
  return CRITERIA.some((c) => results[c] === "fail") === (severity !== null);
}
const SEVERITY_RULE = "severity must be null exactly when every criterion passes";

export const Topic = z.enum(["returns_refunds", "shipping_lost_packages", "account_privacy", "damaged_price_adjustments"]);
export type Topic = z.infer<typeof Topic>;

/** Dev only: a holdout row fails to parse. */
const DevSplit = z.literal("dev");

export const Item = z.object({
  id: z.string().min(1),
  split: DevSplit,
  topic: Topic,
  customerMessage: z.string().min(1),
  reply: z.string().min(1),
});
export type Item = z.infer<typeof Item>;

export const KeyEntry = z.object({
  itemId: z.string().min(1),
  kind: z.enum(["defect", "ambiguous", "clean"]),
});

export const Label = z
  .object({ itemId: z.string().min(1), results: Results, severity: Severity.nullable() })
  .refine((l) => severityMatches(l.results, l.severity), SEVERITY_RULE);

export const Adjudication = z
  .object({ itemId: z.string().min(1), finalResults: Results, finalSeverity: Severity.nullable() })
  .refine((a) => severityMatches(a.finalResults, a.finalSeverity), SEVERITY_RULE);

export const RunNumber = z.union([z.literal(1), z.literal(2), z.literal(3)]);

/** One line per runNumber in runs/<runId>.meta.jsonl. */
export const Run = z.object({
  runId: z.string().min(1),
  model: z.string().min(1),
  runNumber: RunNumber,
  split: DevSplit,
  costUsd: z.number().nonnegative(),
});

/** One line per item per runNumber in runs/<runId>.jsonl. An errored judgment casts no votes. */
export const Judgment = z.discriminatedUnion("status", [
  z.object({
    runId: z.string().min(1),
    runNumber: RunNumber,
    itemId: z.string().min(1),
    status: z.literal("ok"),
    results: Results,
    severity: Severity.nullable(),
  }),
  z.object({
    runId: z.string().min(1),
    runNumber: RunNumber,
    itemId: z.string().min(1),
    status: z.literal("error"),
  }),
]);
export type Judgment = z.infer<typeof Judgment>;

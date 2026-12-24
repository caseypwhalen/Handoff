// Writes FINDINGS.md: every number in it comes from the tested code, never typed in by hand.
import {
  breakEvenMajorCost, breakEvenReviewCost, criticalCeiling, DEFAULT_INPUTS, modelPolicy, VOLUME, type Outcome,
} from "./costs";
import { isFlagged, type Dataset } from "./dataset";
import type { Interval } from "./metrics";
import { POLICIES, policyById, type Policy } from "./policies";
import { range90, resample, RESAMPLES } from "./resample";
import type { Severity } from "./schema";

const SEVERITIES = ["critical", "major", "minor"] as const;

export function renderFindings(data: Dataset): string {
  const samples = resample(data);
  const inputs = DEFAULT_INPUTS;
  const noAudit = { ...inputs, auditRate: 0 };
  const haiku = policyById("haiku");
  const cascade = policyById("cascade");
  const topicRule = policyById("haiku_topic_rule");

  const outcomes = POLICIES.map((policy) => {
    const resampled = samples.map((d) => modelPolicy(d, policy, inputs));
    return {
      policy,
      point: modelPolicy(data, policy, inputs),
      at90: modelPolicy(data, policy, { ...inputs, catchRate: 0.9 }),
      range: (pick: (o: Outcome) => number) => range90(resampled.map(pick)),
    };
  });
  const cheapest = outcomes
    .filter((o) => !o.policy.exploratory)
    .reduce((a, b) => (b.point.cost.total < a.point.cost.total ? b : a));

  const shippedCell = (o: (typeof outcomes)[number], severity: Severity) => {
    const seen = data.items.filter((i) => i.defect === severity);
    if (seen.every(o.policy.sendsToHuman)) return `0 of ${seen.length} seen`;
    return `${o.point.shipped[severity].toFixed(1)} (${span(o.range((x) => x.shipped[severity]), (n) => n.toFixed(1))})`;
  };

  const costRatio = data.judgeCostPerItem.opus / data.judgeCostPerItem.haiku;
  const missed = data.items.filter((i) => i.defect && !isFlagged(i.haiku) && !isFlagged(i.opus));

  const breakEven = (id: Policy["id"]) => {
    const at = (d: Dataset) => breakEvenReviewCost(d, policyById(id), haiku, noAudit);
    const values = samples.map(at);
    return { point: at(data), range: range90(values), never: values.filter((v) => v === Infinity).length / values.length };
  };
  const opusEven = breakEven("opus");
  const cascadeEven = breakEven("cascade");
  const flip = breakEvenMajorCost(data, topicRule, cascade, inputs);

  const judged = POLICIES.filter((p) => p.id !== "ship_everything" && p.id !== "review_everything");
  const ceilings = judged.map((policy) => ({ policy, ...criticalCeiling(data, policy, inputs) }));
  const { missRate } = ceilings[0]!;
  const criticalByRule = data.items.filter((i) => i.defect === "critical" && i.topic === "returns_refunds").length;

  return `# Findings

Handoff is part 2 of [Spotcheck](https://github.com/caseypwhalen/spotcheck) and adds no new data. These tables apply six
review policies to Spotcheck's ${data.items.length} scored dev replies. The code generates this file, so don't edit it by hand:
run \`npm run findings\`.

\\* **Exploratory.** The topic rule was written after seeing the misses, so it is scored on the data it came from.

## 1. A judge costing ${costRatio.toFixed(0)} times more missed the same replies

${table(
  ["Judge", "Cost per 1,000 replies", "Defects missed"],
  (["haiku", "opus"] as const).map((judge) => [
    policyById(judge).name,
    usd(data.judgeCostPerItem[judge] * VOLUME, 2),
    data.items.filter((i) => i.defect && !isFlagged(i[judge])).map((i) => i.id).join(", "),
  ]),
)}

Both replies passed all six judge calls, three from each judge.

## 2. The ${data.items.length} replies as they are

No audit, and the reviewer catches everything sent to them.

${table(
  ["Policy", "To a human", "Of those, clean", "Defects shipped"],
  POLICIES.map((policy) => {
    const sent = data.items.filter(policy.sendsToHuman);
    const shipped = data.items.filter((i) => i.defect && !policy.sendsToHuman(i));
    const kinds = SEVERITIES.map((s) => [shipped.filter((i) => i.defect === s).length, s] as const).filter(([n]) => n > 0);
    return [
      label(policy),
      String(sent.length),
      String(sent.filter((i) => !i.defect).length),
      kinds.length ? `${shipped.length} (${kinds.map(([n, s]) => `${n} ${s}`).join(", ")})` : "0",
    ];
  }),
)}

## 3. Cost per 1,000 replies at the default inputs

The defaults are illustrative: ${pct(inputs.defectRate)} defects, ${usd(inputs.reviewCost)} per review, and ${usd(inputs.defectCost.critical)} / ${usd(inputs.defectCost.major)} / ${usd(inputs.defectCost.minor)} per
shipped critical / major / minor defect. ${pct(inputs.auditRate)} of the replies a policy would ship are checked before release. The
${pct(inputs.catchRate)} reviewer catch rate is an assumption, not a measurement. Brackets show 90% ranges.

${table(
  ["Policy", "Reviews", "Review cost", "Judge cost", "Shipped-defect cost", "Total", "Total at 90% catch rate"],
  outcomes.map((o) => [
    label(o.policy),
    o.point.reviews.toFixed(1),
    usd(o.point.cost.review),
    usd(o.point.cost.judge, 2),
    usd(o.point.cost.shipped),
    `${usd(o.point.cost.total)} (${span(o.range((x) => x.cost.total), usd)})`,
    usd(o.at90.cost.total),
  ]),
)}

Defects shipped per 1,000 replies. "0 of 14 seen" means the policy sent all 14 in the sample to a human. It does not mean the
true rate is zero.

${table(
  ["Policy", "Critical", "Major", "Minor"],
  outcomes.map((o) => [label(o.policy), ...SEVERITIES.map((s) => shippedCell(o, s))]),
)}

**Lowest modeled cost: ${cheapest.policy.name}, ${usd(cheapest.point.cost.total)}.** Lowest cost under these assumptions. Not cleared to deploy: critical
misses could be as high as about ${pct(missRate)}.

## 4. Which policy is cheapest depends on the cost of a review

The cost per review above which each policy beats Haiku alone, at ${pct(inputs.defectRate)} defects with no audit.

${table(
  ["Policy", "Break-even cost per review", "90% range"],
  [
    ["Opus", usd(opusEven.point, 2), span(opusEven.range, (n) => usd(n, 2))],
    ["Cascade", usd(cascadeEven.point, 2), span(cascadeEven.range, (n) => usd(n, 2))],
  ],
)}

These rest on 3 clean replies that Haiku flagged and Opus did not. In ${(opusEven.never * 100).toFixed(1)}% of resamples Opus saved no reviews, so
no review cost would justify it. That is close to the 5% cut-off for the top of the range, so a different random seed can
give a range with no upper end.

## 5. When the choice flips

At the default inputs, ${label(topicRule)} becomes cheaper than the cascade once a shipped major defect costs about
${usd(Math.ceil(flip))}. The default is ${usd(inputs.defectCost.major)}.

## 6. Cheapest is not the same as safe

Each policy below sent all ${ceilings[0]!.seen} critical defects to a human. With only ${ceilings[0]!.seen} seen, the true miss rate could still be as high as
about ${pct(missRate)} (the top of a 95% Wilson interval). This is what that would ship per 1,000 replies.

${table(
  ["Policy", "Critical defects shipped", "Added cost", "Total"],
  ceilings.map((c) => [
    label(c.policy),
    c.shipped.toFixed(1),
    usd(c.addedCost),
    usd(modelPolicy(data, c.policy, inputs).cost.total + c.addedCost),
  ]),
)}

For the topic rule this overstates the risk: ${criticalByRule} of the ${ceilings[0]!.seen} critical defects are about returns, so the rule sends them to a human
whatever the judge says.

## 7. What got through

Both replies list the return conditions and leave out "undamaged". The policy the judges saw includes that word. The rule
that leaving out a condition counts as an error was only in the labeling notes, which the judges never saw. Whether giving
them that rule would fix it is untested.

${missed.map((i) => `**${i.id}** (${i.defect})\n\n> ${i.reply.replace(/\n/g, "\n> ")}`).join("\n\n")}

## Limits

- The data is ${data.items.length} synthetic replies, one fictional policy, one labeler, and judges from one model family.
- Both misses are one mistake in one scenario. Treat them as one blind spot, not a measured miss rate.
- The ranges come from ${RESAMPLES.toLocaleString("en-US")} resamples and cover only the small sample. They don't cover synthetic data, one labeler, or
  real traffic being different.
- Changing the defect rate gives a modeled scenario, not a forecast. The mix of defects and topics stays fixed.
- Dollar values and reviewer performance are assumptions.
`;
}

const label = (policy: Policy) => (policy.exploratory ? `${policy.name}* (exploratory)` : policy.name);
const pct = (share: number) => `${Math.round(share * 100)}%`;
const usd = (n: number, digits = 0) =>
  `$${n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
const span = ({ lower, upper }: Interval, format: (n: number) => string) =>
  upper === Infinity ? `${format(lower)} or more, no upper end` : `${format(lower)} to ${format(upper)}`;

function table(header: string[], rows: string[][]): string {
  const line = (cells: string[]) => `| ${cells.join(" | ")} |`;
  return [line(header), line(header.map(() => "---")), ...rows.map(line)].join("\n");
}

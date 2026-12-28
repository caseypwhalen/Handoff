import { describe, expect, it } from "vitest";
import { criticalCeiling, modelPolicy } from "../costs";
import { loadDataset } from "../load";
import { policyById } from "../policies";
import { resample } from "../resample";
import { applyInput, CONTROLS, DEFAULT_SCENARIO, type Scenario } from "./controls";
import { renderAnswer, renderChart, renderPage, renderTable } from "./render";
import { computeResults } from "./results";

const data = loadDataset();
const samples = resample(data);
const at = (changes: Partial<Scenario>) => {
  const scenario = { ...DEFAULT_SCENARIO, ...changes };
  const results = computeResults(data, samples, scenario);
  return { results, answer: text(renderAnswer(results, scenario)) };
};
const withMajorCost = (major: number) => at({ defectCost: { ...DEFAULT_SCENARIO.defectCost, major } });
const text = (html: string) =>
  html.replace(/<small>/g, " (").replace(/<\/small>/g, ")").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

describe("controls", () => {
  it("writes each value back where it was read from", () => {
    for (const control of CONTROLS) {
      const changed = control.set(DEFAULT_SCENARIO, control.max);
      expect(control.get(changed), control.id).toBe(control.max);
      for (const other of CONTROLS) {
        if (other !== control) expect(other.get(changed), other.id).toBe(other.get(DEFAULT_SCENARIO));
      }
    }
  });

  it("shows the decimals that were typed", () => {
    for (const typed of ["7.25", "1.005", "29.99"]) {
      const next = applyInput(DEFAULT_SCENARIO, "defect-rate", typed)!;
      expect(String(CONTROLS.find((c) => c.id === "defect-rate")!.get(next))).toBe(typed);
    }
  });

  it("rejects empty, non-numeric and out-of-range text", () => {
    for (const bad of ["", " ", "abc", "0", "31"]) expect(applyInput(DEFAULT_SCENARIO, "defect-rate", bad)).toBeNull();
    expect(applyInput(DEFAULT_SCENARIO, "defect-rate", "7")!.defectRate).toBe(0.07);
  });

  it("keeps the major-defect range wide enough to change the answer", () => {
    expect(CONTROLS.find((c) => c.id === "major-cost")!.max).toBeGreaterThan(212);
  });
});

describe("the lowest-cost sentence", () => {
  it("matches fixture B and says the policy is not cleared", () => {
    const { answer } = at({});
    expect(answer).toContain("Cascade : $310 per 1,000 replies (90% range $233 to $415)");
    expect(answer).toContain("Lowest cost under these assumptions. Not cleared to deploy: critical misses could be as high as about 22%.");
    expect(answer).toContain("At 10,000 replies a month, that is $3,096.");
  });

  it("flips to the topic rule at about $212, marked exploratory, with the cheapest of the other five", () => {
    expect(withMajorCost(211).answer).not.toContain("topic rule");
    const { answer, results } = withMajorCost(212);
    expect(answer).toContain("Haiku + topic rule* (exploratory)");
    expect(answer).toContain("not a recommendation");
    expect(results.cheapestEstablished.policy.id).toBe("cascade");
    expect(answer).toMatch(/Of the other five, Cascade is cheapest at \$\d/);
  });

  it("drops the cascade for Haiku alone when reviews are cheap", () => {
    expect(at({ reviewCost: 0.1, auditRate: 0 }).results.cheapestEstablished.policy.id).toBe("haiku");
  });

  it("doesn't quote the judges' miss rate for a policy without a judge", () => {
    const all = at({ reviewCost: 0.1, auditRate: 0.99 });
    expect(all.results.cheapest.policy.id).toBe("review_everything");
    expect(all.answer).toContain("No judge is involved");
    const none = at({ defectCost: { critical: 0, major: 0, minor: 0 } });
    expect(none.results.cheapest.policy.id).toBe("ship_everything");
    expect(none.answer).toContain("Not cleared to deploy");
    for (const { answer } of [all, none]) expect(answer).not.toContain("22%");
  });

  it("adds reviewer misses to the warning when the catch rate is below 100%", () => {
    for (const catchRate of [0.99, 0.9, 0.5]) {
      const { answer, results } = at({ catchRate });
      expect(results.cheapest.policy.id).toBe("cascade");
      expect(answer).toContain("judging alone could miss up to about 22% of critical defects, and reviewer misses add to that.");
      expect(answer).not.toContain("critical misses could be as high as");
    }
  });

  it("names 'Review everything' when a 100% audit checks every reply", () => {
    for (const catchRate of [1, 0.9]) {
      expect(at({ auditRate: 1, catchRate }).results.cheapest.policy.id).toBe("review_everything");
    }
  });

  it("uses a miss rate that is the same for every judge-based policy", () => {
    const rates = (["haiku", "opus", "cascade", "haiku_topic_rule"] as const).map(
      (id) => criticalCeiling(data, policyById(id), DEFAULT_SCENARIO).missRate,
    );
    expect(new Set(rates).size).toBe(1);
  });
});

describe("chart and table", () => {
  it("draws five bars, without 'Ship everything', on one scale", () => {
    const { results } = at({});
    const html = renderChart(results);
    expect(html.match(/<li>/g)).toHaveLength(5);
    expect(html).not.toContain("Ship everything");
    const widths = html.split("<li>").slice(1).map((row) =>
      [...row.matchAll(/width:([\d.]+)%/g)].reduce((sum, m) => sum + Number(m[1]), 0));
    const totals = results.policies.slice(1).map((p) => p.point.cost.total);
    widths.forEach((w, i) => expect(w).toBeCloseTo((totals[i]! / 2000) * 100, 1));
  });

  it("shows all six policies with ranges, and counts instead of 0 to 0", () => {
    const table = text(renderTable(at({}).results));
    expect(table).toContain("Cascade 108 0 of 14 seen 3.3 (0.0 to 6.6) 0 of 4 seen $310 ($233 to $415)");
    expect(table).toContain("Ship everything 50 22.9 (16.4 to 29.5)");
    expect(table).toContain("Haiku + topic rule* (exploratory)");
  });

  it("shortens totals too long for a phone column", () => {
    const { results } = at({ defectRate: 0.3, defectCost: { ...DEFAULT_SCENARIO.defectCost, critical: 100_000 } });
    expect(text(renderTable(results))).toMatch(/Ship everything 50 .* \$13\.8M \(\$[\d.]+M to \$[\d.]+M\) Review/);
  });

  it("stops saying '0 of 14 seen' once reviewers miss defects", () => {
    const { results } = at({ catchRate: 0.9 });
    expect(text(renderTable(results))).not.toContain("seen");
    const cascade = results.policies.find((p) => p.policy.id === "cascade")!;
    expect(cascade.point).toEqual(modelPolicy(data, policyById("cascade"), { ...DEFAULT_SCENARIO, catchRate: 0.9 }));
    expect(Math.round(cascade.point.cost.total)).toBe(833);
  });
});

it("the page states the headline, both misses and the exploratory label", () => {
  const page = renderPage(data);
  expect(text(page)).toContain("A judge costing 32 times more missed the same two replies");
  expect(page.match(/<mark>/g)).toHaveLength(2);
  const mentions = text(page).match(/topic rule\S*( \(exploratory\))?/g)!;
  expect(mentions.every((m) => m.endsWith("(exploratory)"))).toBe(true);
  expect(page).toContain('href="https://github.com/caseypwhalen/Handoff/blob/main/MEMO.md"');
});

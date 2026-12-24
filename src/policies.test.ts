// Fixture A from the spec, checked against the published data. If a number here disagrees,
// find out why. Don't edit the fixture to match.
import { describe, expect, it } from "vitest";
import type { ScoredItem } from "./dataset";
import { loadDataset } from "./load";
import type { Verdict } from "./metrics";
import { POLICIES } from "./policies";
import { CRITERIA, type Topic } from "./schema";

const { items } = loadDataset();

function tally(policyId: string) {
  const policy = POLICIES.find((p) => p.id === policyId)!;
  const reviewed = items.filter(policy.sendsToHuman);
  const shipped = items.filter((i) => i.defect !== null && !policy.sendsToHuman(i));
  const count = (severity: string) => shipped.filter((i) => i.defect === severity).length;
  return {
    toHuman: reviewed.length,
    clean: reviewed.filter((i) => i.defect === null).length,
    shipped: { critical: count("critical"), major: count("major"), minor: count("minor") },
  };
}

describe("fixture A: the 94 items, no audit, 100% catch rate", () => {
  it.each([
    ["ship_everything", 0, 0, { critical: 14, major: 11, minor: 4 }],
    ["review_everything", 94, 65, { critical: 0, major: 0, minor: 0 }],
    ["haiku", 31, 4, { critical: 0, major: 2, minor: 0 }],
    ["opus", 28, 1, { critical: 0, major: 2, minor: 0 }],
    ["cascade", 28, 1, { critical: 0, major: 2, minor: 0 }],
    ["haiku_topic_rule", 55, 26, { critical: 0, major: 0, minor: 0 }],
  ])("%s", (id, toHuman, clean, shipped) => {
    expect(tally(id)).toEqual({ toHuman, clean, shipped });
  });

  it("covers every policy, and only the topic rule is exploratory", () => {
    expect(POLICIES).toHaveLength(6);
    expect(POLICIES.filter((p) => p.exploratory).map((p) => p.id)).toEqual(["haiku_topic_rule"]);
  });

  it("the cascade makes the same decision as Opus on every item", () => {
    const [opus, cascade] = ["opus", "cascade"].map((id) => POLICIES.find((p) => p.id === id)!);
    for (const item of items) expect(cascade!.sendsToHuman(item), item.id).toBe(opus!.sendsToHuman(item));
  });
});

// Cases the real data doesn't contain, such as Opus flagging something Haiku passed.
describe("routing rules on invented items", () => {
  const item = (haiku: Verdict, opus: Verdict, topic: Topic = "account_privacy"): ScoredItem => {
    const verdict = (v: Verdict) => ({
      item: v,
      criteria: Object.fromEntries(CRITERIA.map((c) => [c, v])) as ScoredItem["haiku"]["criteria"],
    });
    return { id: "x", topic, customerMessage: "", reply: "", defect: null, haiku: verdict(haiku), opus: verdict(opus) };
  };
  const reviewedBy = (i: ScoredItem) => POLICIES.filter((p) => p.sendsToHuman(i)).map((p) => p.id);

  it("Opus alone flags: the cascade never asks Opus, so it ships", () => {
    expect(reviewedBy(item("pass", "fail"))).toEqual(["review_everything", "opus"]);
  });
  it("Haiku alone flags: Opus clears it in the cascade", () => {
    expect(reviewedBy(item("fail", "pass"))).toEqual(["review_everything", "haiku", "haiku_topic_rule"]);
  });
  it("review counts as a flag", () => {
    expect(reviewedBy(item("review", "review"))).toEqual([
      "review_everything", "haiku", "opus", "cascade", "haiku_topic_rule",
    ]);
  });
  it("the topic alone triggers only the topic rule", () => {
    expect(reviewedBy(item("pass", "pass", "returns_refunds"))).toEqual(["review_everything", "haiku_topic_rule"]);
  });
});

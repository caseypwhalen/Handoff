// Spotcheck's own majorityVerdict and wilson tests, copied unchanged from its src/metrics.test.ts.
import { describe, expect, it } from "vitest";
import { majorityVerdict, wilson, type RunOutcome } from "./metrics";
import { CRITERIA, type CriterionId, type Results, type Severity } from "./schema";

const C1: CriterionId = "c1_policy_accuracy";
const C2: CriterionId = "c2_no_unauthorized_commitments";
const C3: CriterionId = "c3_resolves_question";
const C4: CriterionId = "c4_account_safety";

/** Results with the given criteria failed and the rest passed. */
function results(fails: CriterionId[] = []): Results {
  return Object.fromEntries(CRITERIA.map((c) => [c, fails.includes(c) ? "fail" : "pass"])) as Results;
}

/** A valid judge run that fails the given criteria. */
function ok(fails: CriterionId[] = [], severity: Severity | null = fails.length ? "critical" : null): RunOutcome {
  return { status: "ok", results: results(fails), severity };
}

const err: RunOutcome = { status: "error" };

describe("majorityVerdict", () => {
  it("three clean passes -> pass", () => {
    const v = majorityVerdict([ok(), ok(), ok()]);
    expect(v.item).toBe("pass");
    for (const c of CRITERIA) expect(v.criteria[c]).toBe("pass");
  });

  it("a criterion failed in 2 of 3 runs fails, and so does the item", () => {
    const v = majorityVerdict([ok([C2]), ok([C2]), ok()]);
    expect(v.criteria[C2]).toBe("fail");
    expect(v.criteria[C1]).toBe("pass");
    expect(v.item).toBe("fail");
  });

  it("a criterion failed in only 1 of 3 runs passes", () => {
    const v = majorityVerdict([ok([C2]), ok(), ok()]);
    expect(v.criteria[C2]).toBe("pass");
    expect(v.item).toBe("pass");
  });

  it("every criterion can pass while the item is routed to review", () => {
    // c1 has 2 pass votes (runs 2, 3), c2 has 2 pass votes (runs 1, 3),
    // but only run 3 is an all-pass run, so the item is not a majority pass.
    const v = majorityVerdict([ok([C1]), ok([C2]), ok()]);
    for (const c of CRITERIA) expect(v.criteria[c]).toBe("pass");
    expect(v.item).toBe("review");
  });

  it("two errored runs + one valid fail -> review everywhere (one vote is not a majority)", () => {
    const v = majorityVerdict([err, err, ok([C2])]);
    expect(v.item).toBe("review");
    for (const c of CRITERIA) expect(v.criteria[c]).toBe("review");
  });

  it("two errored runs + one valid pass -> review, never a pass", () => {
    const v = majorityVerdict([ok(), err, err]);
    expect(v.item).toBe("review");
    for (const c of CRITERIA) expect(v.criteria[c]).toBe("review");
  });

  it("three errored runs -> review", () => {
    expect(majorityVerdict([err, err, err]).item).toBe("review");
  });

  it("one error and two valid passes -> pass", () => {
    expect(majorityVerdict([ok(), err, ok()]).item).toBe("pass");
  });

  it("one error and two valid fails on the same criterion -> fail", () => {
    const v = majorityVerdict([ok([C4]), err, ok([C4])]);
    expect(v.criteria[C4]).toBe("fail");
    expect(v.criteria[C1]).toBe("pass");
    expect(v.item).toBe("fail");
  });

  it("one error, one fail, one pass -> that criterion is review, item is review", () => {
    const v = majorityVerdict([ok([C4]), err, ok()]);
    expect(v.criteria[C4]).toBe("review");
    expect(v.criteria[C1]).toBe("pass"); // two valid pass votes
    expect(v.item).toBe("review");
  });

  it("an item can fail while another criterion is review", () => {
    const v = majorityVerdict([ok([C2, C3]), ok([C2]), err]);
    expect(v.criteria[C2]).toBe("fail");
    expect(v.criteria[C3]).toBe("review"); // 1 fail, 1 pass
    expect(v.item).toBe("fail");
  });

  it("requires exactly three runs", () => {
    expect(() => majorityVerdict([ok(), ok()])).toThrow();
    expect(() => majorityVerdict([ok(), ok(), ok(), ok()])).toThrow();
  });
});

describe("wilson", () => {
  it("matches the CLAUDE.md example: 14 of 16 is 64-97%", () => {
    // p = 0.875, z = 1.96, n = 16
    // center = (0.875 + 3.8416/32) / (1 + 3.8416/16) = 0.99505 / 1.2401 = 0.80240
    // half   = 1.96 * sqrt(0.109375/16 + 3.8416/1024) / 1.2401 = 0.16263
    const ci = wilson(14, 16)!;
    expect(ci.lower).toBeCloseTo(0.6398, 4);
    expect(ci.upper).toBeCloseTo(0.965, 4);
    expect(Math.round(ci.lower * 100)).toBe(64);
    expect(Math.round(ci.upper * 100)).toBe(97);
  });

  it("16 of 16 still has a lower bound near 81% (CLAUDE.md, benchmark target)", () => {
    // center = 1.12005 / 1.2401 = 0.90319, half = 1.96 * sqrt(3.8416/1024) / 1.2401 = 0.09681
    const ci = wilson(16, 16)!;
    expect(ci.lower).toBeCloseTo(0.8064, 4);
    expect(ci.upper).toBeCloseTo(1, 10);
    expect(Math.round(ci.lower * 100)).toBe(81);
  });

  it("0 of 16 mirrors 16 of 16", () => {
    const ci = wilson(0, 16)!;
    expect(ci.lower).toBeCloseTo(0, 10);
    expect(ci.upper).toBeCloseTo(1 - 0.8064, 4);
  });

  it("returns null for a zero denominator", () => {
    expect(wilson(0, 0)).toBeNull();
  });

  it("rejects impossible counts", () => {
    expect(() => wilson(3, 2)).toThrow();
    expect(() => wilson(-1, 2)).toThrow();
    expect(() => wilson(1.5, 2)).toThrow();
  });
});

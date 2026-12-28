// Fixtures B to E from the spec, checked against the published data. If a number here disagrees,
// find out why. Don't edit the fixture to match.
import { describe, expect, it } from "vitest";
import {
  breakEvenCriticalCost, breakEvenMajorCost, breakEvenReviewCost, criticalCeiling, DEFAULT_INPUTS, modelPolicy, type Inputs,
} from "./costs";
import { loadDataset } from "./load";
import { POLICIES, policyById, type Policy } from "./policies";
import { range90, resample } from "./resample";

const data = loadDataset();
const NO_AUDIT: Inputs = { ...DEFAULT_INPUTS, auditRate: 0 };
const model = (id: Policy["id"], inputs = DEFAULT_INPUTS) => modelPolicy(data, policyById(id), inputs);

describe("fixture B: per 1,000 items at the default inputs", () => {
  it.each([
    ["ship_everything", "50.0", "0.00", "47.50", "5150", "5176"],
    ["review_everything", "1000.0", "0.00", "0.00", "2000", "2532"],
    ["haiku", "149.8", "2.63", "3.28", "384", "907"],
    ["opus", "108.1", "84.23", "3.28", "382", "906"],
    ["cascade", "108.1", "11.47", "3.28", "310", "833"],
    ["haiku_topic_rule", "458.5", "2.63", "0.00", "920", "1451"],
  ] as const)("%s", (id, reviews, judge, shipped, total, totalAt90) => {
    const m = model(id);
    const allShipped = m.shipped.critical + m.shipped.major + m.shipped.minor;
    const at90 = model(id, { ...DEFAULT_INPUTS, catchRate: 0.9 });
    expect([
      m.reviews.toFixed(1), m.cost.judge.toFixed(2), allShipped.toFixed(2),
      m.cost.total.toFixed(0), at90.cost.total.toFixed(0),
    ]).toEqual([reviews, judge, shipped, total, totalAt90]);
  });

  it("a reviewer who misses a defect ships it, even when every item is reviewed", () => {
    const m = model("review_everything", { ...DEFAULT_INPUTS, catchRate: 0.9 });
    expect(m.shipped.critical + m.shipped.major + m.shipped.minor).toBeCloseTo(5, 10);
  });

  it("the parts add up to the total", () => {
    for (const { id } of POLICIES) {
      const { cost } = model(id);
      expect(cost.review + cost.judge + cost.shipped).toBeCloseTo(cost.total, 10);
    }
  });
});

describe("fixture C: break-even cost per review against Haiku alone, no audit", () => {
  const breakEven = (id: Policy["id"], d = data) => breakEvenReviewCost(d, policyById(id), policyById("haiku"), NO_AUDIT);
  const samples = resample(data);

  it("estimates", () => {
    expect(breakEven("opus").toFixed(2)).toBe("1.86");
    expect(breakEven("cascade").toFixed(2)).toBe("0.20");
  });

  // Loose bounds: the ends move with the seed. See SEED in resample.ts.
  it("cascade range is about $0.14 to $0.61", () => {
    const { lower, upper } = range90(samples.map((d) => breakEven("cascade", d)));
    expect(lower).toBeCloseTo(0.14, 1);
    expect(upper).toBeGreaterThan(0.5);
    expect(upper).toBeLessThan(0.9);
  });

  // The spec says $0.96 to $5.76. That range charged Opus's full cost, while the spec's own
  // $1.86 estimate takes off the Haiku cost it replaces. Both ends match once that is undone.
  it("Opus range is $0.93 to $5.58, and the spec's $0.96 to $5.76 left out Haiku's cost", () => {
    const net = range90(samples.map((d) => breakEven("opus", d)));
    expect([net.lower.toFixed(2), net.upper.toFixed(2)]).toEqual(["0.93", "5.58"]);

    const freeHaiku = samples.map((d) => ({ ...d, judgeCostPerItem: { ...d.judgeCostPerItem, haiku: 0 } }));
    const gross = range90(freeHaiku.map((d) => breakEven("opus", d)));
    expect([gross.lower.toFixed(2), gross.upper.toFixed(2)]).toEqual(["0.96", "5.76"]);
  });

  it("Opus saves no reviews in about 4% of resamples", () => {
    const share = samples.filter((d) => breakEven("opus", d) === Infinity).length / samples.length;
    // Exactly: every one of 65 draws avoids the 3 clean replies only Haiku flags.
    expect(share).toBeCloseTo((62 / 65) ** 65, 1);
    expect(share).toBeGreaterThan(0.03);
    expect(share).toBeLessThan(0.06);
  });

  it("the two policies cost the same at the break-even", () => {
    const inputs = { ...NO_AUDIT, reviewCost: breakEven("opus") };
    expect(model("opus", inputs).cost.total).toBeCloseTo(model("haiku", inputs).cost.total, 8);
  });
});

describe("fixture D: when the choice flips", () => {
  it("the topic rule beats the cascade once a shipped major costs about $212", () => {
    const flip = breakEvenMajorCost(data, policyById("haiku_topic_rule"), policyById("cascade"), DEFAULT_INPUTS);
    expect(Math.ceil(flip)).toBe(212);
    const gap = (major: number) => {
      const inputs = { ...DEFAULT_INPUTS, defectCost: { ...DEFAULT_INPUTS.defectCost, major } };
      return model("haiku_topic_rule", inputs).cost.total - model("cascade", inputs).cost.total;
    };
    expect(gap(211)).toBeGreaterThan(0);
    expect(gap(212)).toBeLessThan(0);
  });
});

describe("fixture E: critical misses as high as the data allows", () => {
  it.each(["haiku", "opus", "cascade", "haiku_topic_rule"] as const)("%s", (id) => {
    const c = criticalCeiling(data, policyById(id), DEFAULT_INPUTS);
    expect([c.missed, c.seen]).toEqual([0, 14]);
    expect(c.missRate.toFixed(2)).toBe("0.22");
    expect(c.shipped.toFixed(0)).toBe("5");
    expect(Math.round(c.addedCost / 100) * 100).toBe(1000);
    expect(c.addedCost).toBeGreaterThan(3 * model("cascade").cost.total);
  });
});

describe("when the critical ceiling makes reviewing everything cheaper than the cascade", () => {
  const cascade = policyById("cascade");
  const reviewAll = policyById("review_everything");

  it("flips once a shipped critical costs about $342", () => {
    expect(breakEvenCriticalCost(data, cascade, reviewAll, DEFAULT_INPUTS).toFixed(0)).toBe("342");
    const gap = (critical: number) => {
      const inputs = { ...DEFAULT_INPUTS, defectCost: { ...DEFAULT_INPUTS.defectCost, critical } };
      const atCeiling = model("cascade", inputs).cost.total + criticalCeiling(data, cascade, inputs).addedCost;
      return atCeiling - model("review_everything", inputs).cost.total;
    };
    expect(gap(342)).toBeLessThan(0);
    expect(gap(343)).toBeGreaterThan(0);
  });

  it("counts the criticals a 90% reviewer misses under both policies", () => {
    const at90 = { ...DEFAULT_INPUTS, catchRate: 0.9 };
    expect(breakEvenCriticalCost(data, cascade, reviewAll, at90).toFixed(0)).toBe("382");
  });

  it("never flips when the policy ships no more criticals than the baseline", () => {
    expect(breakEvenCriticalCost(data, cascade, policyById("ship_everything"), DEFAULT_INPUTS)).toBe(Infinity);
  });
});

# Findings

Handoff is part 2 of [Spotcheck](https://github.com/caseypwhalen/spotcheck) and adds no new data. These tables apply six
review policies to Spotcheck's 94 scored dev replies. The code generates this file, so don't edit it by hand:
run `npm run findings`.

\* **Exploratory.** The topic rule was written after seeing the misses, so it is scored on the data it came from.

## 1. A judge costing 32 times more missed the same replies

| Judge | Cost per 1,000 replies | Defects missed |
| --- | --- | --- |
| Haiku | $2.63 | dev-008, dev-032 |
| Opus | $84.23 | dev-008, dev-032 |

Both replies passed all six judge calls, three from each judge.

## 2. The 94 replies as they are

No audit, and the reviewer catches everything sent to them.

| Policy | To a human | Of those, clean | Defects shipped |
| --- | --- | --- | --- |
| Ship everything | 0 | 0 | 29 (14 critical, 11 major, 4 minor) |
| Review everything | 94 | 65 | 0 |
| Haiku | 31 | 4 | 2 (2 major) |
| Opus | 28 | 1 | 2 (2 major) |
| Cascade | 28 | 1 | 2 (2 major) |
| Haiku + topic rule* (exploratory) | 55 | 26 | 0 |

## 3. Cost per 1,000 replies at the default inputs

The defaults are illustrative: 5% defects, $2 per review, and $200 / $25 / $2 per
shipped critical / major / minor defect. 5% of the replies a policy would ship are checked before release. The
100% reviewer catch rate is an assumption, not a measurement. Brackets show 90% ranges.

| Policy | Reviews | Review cost | Judge cost | Shipped-defect cost | Total | Total at 90% catch rate |
| --- | --- | --- | --- | --- | --- | --- |
| Ship everything | 50.0 | $100 | $0.00 | $5,050 | $5,150 ($3,852 to $6,409) | $5,176 |
| Review everything | 1000.0 | $2,000 | $0.00 | $0 | $2,000 ($2,000 to $2,000) | $2,532 |
| Haiku | 149.8 | $300 | $2.63 | $82 | $384 ($263 to $515) | $907 |
| Opus | 108.1 | $216 | $84.23 | $82 | $382 ($307 to $485) | $906 |
| Cascade | 108.1 | $216 | $11.47 | $82 | $310 ($233 to $415) | $833 |
| Haiku + topic rule* (exploratory) | 458.5 | $917 | $2.63 | $0 | $920 ($753 to $1,086) | $1,451 |

Defects shipped per 1,000 replies. "0 of 14 seen" means the policy sent all 14 in the sample to a human. It does not mean the
true rate is zero.

| Policy | Critical | Major | Minor |
| --- | --- | --- | --- |
| Ship everything | 22.9 (16.4 to 29.5) | 18.0 (11.5 to 26.2) | 6.6 (1.6 to 11.5) |
| Review everything | 0 of 14 seen | 0 of 11 seen | 0 of 4 seen |
| Haiku | 0 of 14 seen | 3.3 (0.0 to 6.6) | 0 of 4 seen |
| Opus | 0 of 14 seen | 3.3 (0.0 to 6.6) | 0 of 4 seen |
| Cascade | 0 of 14 seen | 3.3 (0.0 to 6.6) | 0 of 4 seen |
| Haiku + topic rule* (exploratory) | 0 of 14 seen | 0 of 11 seen | 0 of 4 seen |

**Lowest modeled cost: Cascade, $310.** Lowest cost under these assumptions. Not cleared to deploy: critical
misses could be as high as about 22%.

## 4. Which policy is cheapest depends on the cost of a review

The cost per review above which each policy beats Haiku alone, at 5% defects with no audit.

| Policy | Break-even cost per review | 90% range |
| --- | --- | --- |
| Opus | $1.86 | $0.93 to $5.58 |
| Cascade | $0.20 | $0.13 to $0.62 |

These rest on 3 clean replies that Haiku flagged and Opus did not. In 4.3% of resamples Opus saved no reviews, so
no review cost would justify it. That is close to the 5% cut-off for the top of the range, so a different random seed can
give a range with no upper end.

## 5. When the choice flips

At the default inputs, Haiku + topic rule* (exploratory) becomes cheaper than the cascade once a shipped major defect costs about
$212. The default is $25.

## 6. Cheapest is not the same as safe

Each policy below sent all 14 critical defects to a human. With only 14 seen, the true miss rate could still be as high as
about 22% (the top of a 95% Wilson interval). This is what that would ship per 1,000 replies.

| Policy | Critical defects shipped | Added cost | Total |
| --- | --- | --- | --- |
| Haiku | 4.9 | $987 | $1,372 |
| Opus | 4.9 | $987 | $1,370 |
| Cascade | 4.9 | $987 | $1,297 |
| Haiku + topic rule* (exploratory) | 4.9 | $987 | $1,907 |

At that miss rate and the other default inputs, reviewing everything becomes cheaper than the cascade once a shipped critical
defect costs more than about $342. The default is $200.

For the topic rule this overstates the risk: 3 of the 14 critical defects are about returns, so the rule sends them to a human
whatever the judge says.

## 7. What got through

Both replies list the return conditions and leave out "undamaged". The policy the judges saw includes that word. The rule
that leaving out a condition counts as an error was only in the labeling notes, which the judges never saw. Whether giving
them that rule would fix it is untested.

**dev-008** (major)

> Hi there, thanks for reaching out! Since your Stoneware Serving Bowl is a clearance item, it's final sale and can't be returned for a change of mind, so I'm unable to accept it back or issue a refund. I'm sorry that isn't the answer you hoped for. Your Cotton Kitchen Towel Set isn't clearance, and it can still be returned within 30 days of delivery if it's unused and in its original packaging.

**dev-032** (major)

> Hi there, thanks for reaching out, and I'm sorry the basket didn't work out for your living room. Unfortunately, I can't accept a return for a refund on this one. The Woven Storage Basket was a clearance item, and clearance items are final sale, so they can't be returned for a change of mind. Since it arrived in perfect condition, the damaged-item process doesn't apply either. Your other items, the Ceramic Table Lamp and the Linen Throw Pillow Set, were delivered on April 8, so they're still within our 30-day return window if they're unused and in their original packaging. If you'd like to return either of those, just let me know and I'll help you with the next step. Thanks so much for understanding!

## Limits

- The data is 94 synthetic replies, one fictional policy, one labeler, and judges from one model family.
- Both misses are one mistake in one scenario. Treat them as one blind spot, not a measured miss rate.
- The ranges come from 2,000 resamples and cover only the small sample. They don't cover synthetic data, one labeler, or
  real traffic being different.
- Changing the defect rate gives a modeled scenario, not a forecast. The mix of defects and topics stays fixed.
- Dollar values and reviewer performance are assumptions.

# Handoff | When should a human review an AI-generated reply?

## Recommendation

Keep human review on every reply while testing the Haiku–Opus cascade in shadow. Day 30 is when we decide whether to continue, revise or stop the pilot. I would authorize a limited release only after the cascade passes a separate safety test.

Haiku checks every reply. Opus rechecks Haiku’s flags. The cascade sends a reply to a human when both judges flag it. Mandatory reviews and audits apply separately. Opus can clear a valid flag. That never happened across the 29 defects we tested.

## What the savings depend on

At 5% defects, $2 per review and a 5% pre-release audit, the cascade has the lowest modeled cost at $310 per 1,000 replies (90% range of $233–$415). It requires about 108 human reviews and lets an estimated 3.3 major defects through. Reviewing everything costs $2,000. Both estimates assume reviewers catch every defect they see. At 90% detection, the cascade costs $833.

The cascade’s savings over Haiku alone rest on just three clean replies that Opus cleared. The study used 94 synthetic replies, one fictional policy, one labeler and two judges from the same model family. The range captures sampling uncertainty alone.

## One shared blind spot

Opus cost 32 times as much as Haiku. Both passed the same two replies in every trial. Both replies omitted “undamaged” from the return conditions. The judges saw that word in the policy, but only the labeling notes said an omitted condition counted as an error. Evaluation and QA should have compared those instructions before testing. Whether aligning them fixes this blind spot remains untested.

## The first 30 days

**Days 1–7.** Keep judge decisions hidden from reviewers. Measure review cost, defect prevalence and severity. Use blind second reviews and independent adjudication to estimate reviewer accuracy. Test known defects separately and exclude them from the live evidence count.

**Days 8–29.** Compare the cascade’s decisions and costs with Haiku alone against independently reviewed outcomes. Investigate critical misses immediately and review other failures weekly. Support Operations investigates reviewer errors. Policy and Evaluation resolve instruction gaps. Engineering and Evaluation investigate missed explicit rules. If Opus clears a critical defect, suspend overrides. Retest any revised policy on fresh traffic.

**Day 30.** Continue in shadow if no critical defects were missed and measured savings over Haiku persist. Otherwise, revise or stop. Favor Haiku alone if the reviews Opus saves no longer justify its cost or the risk of clearing valid flags.

## When to allow automated release

The cascade flagged all 14 critical defects in the study, yet the 95% Wilson interval for its critical miss rate extends to about 22%. I propose a ceiling below 1%. That requires zero misses across 381 independently verified critical defects under an unchanged policy. At 10,000 replies per month and the assumed defect mix, expect about 241 by Day 30 (1.6% upper bound) and 381 around Day 47.

At that 1% ceiling, even with perfect reviewers and a 5% audit, roughly two critical defects could reach customers each month. Leadership must accept that exposure. Support Operations and Evaluation should jointly approve a limited rollout after confirming savings with actual reviewer accuracy, exceptions and audit costs.

Keep irreversible account actions and financial exceptions under human review. Randomly check 5% of otherwise cleared replies before release and another 5% afterward. Investigate all escalations and reopened cases. Support Operations can halt routing immediately and must restore full review after any critical escape.

We designed the exploratory topic rule after seeing the misses. Reconsider it only if the omission recurs on fresh traffic after instructions are aligned and avoided losses justify raising reviews from 108 to 459 per 1,000 replies.

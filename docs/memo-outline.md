# Memo outline

For Casey to sketch in bullets, then write as `MEMO.md` (one page). This file holds structure, evidence pointers and
questions, not draft prose. Section numbers refer to [FINDINGS.md](../FINDINGS.md).

**Next step:** answer the questions below in rough bullets. If that isn't a compelling page, rethink it before the web page
is built.

## 1. The decision, and the assumptions behind it

Evidence: §3 (costs), §4 (break-evens)

- Which policy would you start with, and is it the cheapest one?
- Which one or two default inputs does that choice lean on most?
- What do you know about the reviewer catch rate, given that 100% is assumed?

## 2. What it costs and what still gets through

Evidence: §3 (costs and shipped defects), §6 (critical misses)

- Which single cost number belongs in the memo, and with which range?
- How do you say "0 of 14 seen" and "could be about 22%" in one breath?
- Would you accept that ceiling? If not, how many critical defects would you need to see caught first?

## 3. Why paying for a better judge didn't help

Evidence: §1 (cost and misses), §7 (the two replies)

- What was observed, and what is only a hypothesis?
- Who could have noticed that the labeling rule never reached the judges, and when?

## 4. The first 30 days of a real rollout (the centerpiece)

Evidence: mostly your own judgment. Pick the few questions that matter most.

- **Before routing anything:** what would you measure while humans still review everything?
- **First routing:** what stays under mandatory review no matter what the judge says?
- **When something gets through:** how do you tell a bad instruction from a bad judge from a bad reviewer, and who owns the fix?
- **Scale or roll back:** which numbers decide it, and who makes the call?
- **Auditing:** a check before release stops some defects. Sampling after release can't, but it shows when quality is
  changing. How much of each?

## 5. What would change my mind

Evidence: §4 (cost per review), §5 (cost of a major defect), §6 (critical misses)

- Which result in the first 30 days would make you pick a different policy?
- What would it take to trust the topic rule, given that it was written after seeing the misses?

## Wording to keep to

- Say the misses are one blind spot, not a measured miss rate.
- Don't say the policy was incomplete, or that a better rubric solves this.
- Call the topic rule exploratory every time, and don't recommend it.
- Call the cascade a cost trade-off, not a safer design. Opus can clear something Haiku was right to flag. That happened 0
  times in 29 defects here.
- Use no Paradigm data, screenshots, customer names or vendor terms.

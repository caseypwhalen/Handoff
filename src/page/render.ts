// The page as HTML. `renderPage` runs at build time; the browser redraws only the three results
// blocks when an input changes.
import { VOLUME } from "../costs";
import { isFlagged, type Dataset, type JudgeName } from "../dataset";
import { pct, span, usd } from "../format";
import { policyById, type Policy } from "../policies";
import { resample, RESAMPLES } from "../resample";
import { CONTROLS, DEFAULT_SCENARIO, type Control, type Scenario } from "./controls";
import { computeResults, type PolicyResult, type Results } from "./results";
import { Severity } from "../schema";

const SPOTCHECK = "https://github.com/caseypwhalen/spotcheck";
const MEMO = "https://github.com/caseypwhalen/Handoff/blob/main/MEMO.md";

const SENDS_TO_HUMAN: Record<Policy["id"], string> = {
  ship_everything: "Only audited replies go to a human",
  review_everything: "Every reply goes to a human",
  haiku: "A reply goes to a human when Haiku flags it",
  opus: "A reply goes to a human when Opus flags it",
  cascade: "A reply goes to a human when Haiku flags it and Opus agrees",
  haiku_topic_rule: "A reply goes to a human when Haiku flags it or it is about returns",
};

export function renderPage(data: Dataset): string {
  const scenario = DEFAULT_SCENARIO;
  const results = computeResults(data, resample(data), scenario);
  const defects = data.items.filter((i) => i.defect);
  const missedBy = (judge: JudgeName) => defects.filter((i) => !isFlagged(i[judge]));
  const missedByBoth = missedBy("haiku").filter((i) => !isFlagged(i.opus));
  const costRatio = data.judgeCostPerItem.opus / data.judgeCostPerItem.haiku;
  const cleared = defects.filter((i) => isFlagged(i.haiku) && !isFlagged(i.opus)).length;

  return `
<header>
  <p class="eyebrow">Handoff · Part 2 of <a href="${SPOTCHECK}">Spotcheck</a></p>
  <p>Spotcheck asked whether an AI judge can be trusted to find mistakes in AI-written support replies.
  Handoff takes the same ${data.items.length} replies, adds no new data, and asks when a human should still check.</p>
</header>
<main>
  <section>
    <h1>A judge costing ${costRatio.toFixed(0)} times more missed the same ${count(missedByBoth.length)} replies</h1>
    <table class="judges">
      <thead><tr><th scope="col">Judge</th><th scope="col">Cost per ${VOLUME.toLocaleString("en-US")} replies</th><th scope="col">Defects missed</th></tr></thead>
      <tbody>${(["haiku", "opus"] as const)
        .map(
          (judge) => `
        <tr><th scope="row">${policyById(judge).name}</th><td>${usd(data.judgeCostPerItem[judge] * VOLUME, 2)}</td><td>${missedBy(judge).length} of ${defects.length}</td></tr>`,
        )
        .join("")}
      </tbody>
    </table>
    <p>Both judges are Claude models. Each read every reply three times and passed these ${count(missedByBoth.length)} every time.
    <a href="#missed">See what got through</a>.</p>
  </section>

  <section aria-labelledby="cost">
    <h2 id="cost">Lowest modeled cost</h2>
    <div id="answer" aria-live="polite">${renderAnswer(results, scenario)}</div>
    <form id="inputs" autocomplete="off">
      <p class="quiet">Try your own numbers. The defaults are illustrative, not measured.</p>
      ${CONTROLS.filter((c) => !c.advanced).map((c) => renderControl(c, scenario)).join("")}
      <details>
        <summary>Advanced assumptions</summary>
        ${CONTROLS.filter((c) => c.advanced).map((c) => renderControl(c, scenario)).join("")}
      </details>
      <button type="reset">Reset to defaults</button>
    </form>
  </section>

  <section aria-labelledby="chart-title">
    <h2 id="chart-title">Where the money goes</h2>
    <p class="quiet">Cost per ${VOLUME.toLocaleString("en-US")} replies.
    “Ship everything” is only in the table, because its bar would flatten the rest.</p>
    <div id="chart">${renderChart(results)}</div>
  </section>

  <section aria-labelledby="table-title">
    <h2 id="table-title">What each policy ships</h2>
    <p class="quiet">Per ${VOLUME.toLocaleString("en-US")} replies, with 90% ranges. “0 of ${results.seen.critical} seen” means none of the
    ${results.seen.critical} in the sample shipped. It does not mean the true rate is zero.</p>
    <div id="table">${renderTable(results)}</div>
    <p class="quiet">* Exploratory: this rule was written after seeing the misses, so it is scored on the data it came from.</p>
  </section>

  <section aria-labelledby="missed">
    <h2 id="missed">What got through</h2>
    <p>Spotcheck’s policy accepts returns of “unused, <strong>undamaged</strong> items in original packaging”.
    Both replies list those conditions and leave out “undamaged”.</p>
    ${missedByBoth.map((i) => renderMissedReply(i.reply)).join("")}
    <p>The judges saw the full policy. They did not see the rule that leaving out a condition counts as an error,
    which was only in the labeling notes. Whether giving them that rule would fix it is untested.</p>
  </section>

  <section aria-labelledby="limits">
    <h2 id="limits">Limits</h2>
    <ul>
      <li>The data is ${data.items.length} synthetic replies, one fictional policy, one labeler, and judges from one model family.</li>
      <li>Both misses are one mistake in one scenario. Treat them as one blind spot, not a measured miss rate.</li>
      <li>The cascade is a cost trade-off, not a safer design. Opus can clear something Haiku was right to flag. That
      happened ${cleared} times in ${defects.length} defects here, but it could in production.</li>
      <li>The ranges come from ${RESAMPLES.toLocaleString("en-US")} resamples and cover only the small sample. They don’t cover synthetic
      data, one labeler, or real traffic being different.</li>
      <li>Changing the defect rate gives a modeled scenario, not a forecast. The mix of defects and topics stays fixed.</li>
      <li>Dollar values and reviewer performance are assumptions.</li>
    </ul>
    <p><a href="${MEMO}">Read the memo</a> for the recommendation and the first 30 days of a rollout.</p>
  </section>
</main>`;
}

export function renderAnswer(results: Results, scenario: Scenario): string {
  const { cheapest, cheapestEstablished, criticalMissRate, monthlyCost } = results;
  const { policy, point, totalRange } = cheapest;
  const other = policy.exploratory
    ? ` It was written after seeing the misses, so it is not a recommendation. Of the other five, <strong>${cheapestEstablished.policy.name}</strong>
      is cheapest at ${usd(cheapestEstablished.point.cost.total)}.`
    : "";
  return `
    <p class="answer"><strong>${label(policy)}</strong>: ${usd(point.cost.total)} per ${VOLUME.toLocaleString("en-US")} replies
    (90% range ${span(totalRange, usd)}).
    ${SENDS_TO_HUMAN[policy.id]}.${other}</p>
    <p class="caution">Lowest cost under these assumptions. ${caution(policy, criticalMissRate, scenario.catchRate)}</p>
    <p class="quiet">At ${scenario.monthlyVolume.toLocaleString("en-US")} replies a month, that is ${usd(monthlyCost)}.</p>`;
}

/**
 * The critical-miss ceiling is about the judges, so it doesn't fit the two policies that use none.
 * It is also not the whole risk once reviewers miss defects too.
 */
function caution(policy: Policy, criticalMissRate: number, catchRate: number): string {
  if (policy.id === "ship_everything") return "Not cleared to deploy: only audited replies are checked at all.";
  if (policy.id === "review_everything") return "No judge is involved, so what ships depends on what the reviewer catches.";
  if (catchRate < 1) {
    return `<strong>Not cleared to deploy:</strong> judging alone could miss up to about ${pct(criticalMissRate)} of critical defects,
      and reviewer misses add to that.`;
  }
  return `<strong>Not cleared to deploy:</strong> critical misses could be as high as about ${pct(criticalMissRate)}.`;
}

export function renderChart(results: Results): string {
  const shown = results.policies.filter((p) => p.policy.id !== "ship_everything");
  const max = Math.max(...shown.map((p) => p.point.cost.total));
  const rows = shown.map(({ policy, point: { cost } }) => {
    const parts = [["review", "Review", cost.review], ["judge", "Judge", cost.judge], ["shipped", "Shipped defects", cost.shipped]] as const;
    return `
      <li>
        <div class="bar-head"><strong>${label(policy)}</strong><span>${usd(cost.total)}</span></div>
        <div class="quiet">${SENDS_TO_HUMAN[policy.id]}</div>
        <div class="bar" aria-hidden="true">${parts
          .filter(([, , value]) => value > 0)
          .map(([kind, , value]) => `<span class="${kind}" style="width:${((value / max) * 100).toFixed(2)}%"></span>`)
          .join("")}</div>
        <div class="parts">${parts
          .map(([kind, name, value]) => `<span><i class="${kind}" aria-hidden="true"></i>${name} ${usd(value, value > 0 && value < 10 ? 2 : 0)}</span>`)
          .join(" ")}</div>
      </li>`;
  });
  return `<ul class="bars">${rows.join("")}</ul>`;
}

export function renderTable(results: Results): string {
  const range = (text: string) => `<small>${text}</small>`;
  const shipped = (p: PolicyResult, severity: Severity) =>
    p.point.shipped[severity] === 0
      ? `0 of ${results.seen[severity]} seen`
      : `${p.point.shipped[severity].toFixed(1)}${range(span(p.shippedRange[severity], (n) => n.toFixed(1)))}`;
  // The policy name gets its own row, so the five numbers fit across a phone.
  const groups = results.policies.map(
    (p) => `
    <tbody>
      <tr><th colspan="5" scope="rowgroup">${label(p.policy)}</th></tr>
      <tr><td>${p.point.reviews.toLocaleString("en-US", { maximumFractionDigits: 0 })}</td>${Severity.options
        .map((s) => `<td>${shipped(p, s)}</td>`)
        .join("")}<td>${tableUsd(p.point.cost.total)}${range(span(p.totalRange, tableUsd))}</td></tr>
    </tbody>`,
  );
  return `
    <table class="policies">
      <thead>
        <tr><th rowspan="2" scope="col">Reviews</th><th colspan="3" scope="colgroup">Defects shipped</th><th rowspan="2" scope="col">Total cost</th></tr>
        <tr><th scope="col">Critical</th><th scope="col">Major</th><th scope="col">Minor</th></tr>
      </thead>${groups.join("")}
    </table>`;
}

function renderControl(control: Control, scenario: Scenario): string {
  const { id, label: name, unit, min, max, step, advanced, note } = control;
  const attributes = `data-input="${id}" min="${min}" max="${max}" step="${step}" value="${control.get(scenario)}"`;
  const describedBy = note ? ` aria-describedby="${id}-note"` : "";
  return `
      <div class="control">
        <label for="${id}">${name}</label>
        <span class="box">${unit === "$" ? "$" : ""}<input id="${id}" type="number" inputmode="decimal" ${attributes}${describedBy} />${unit === "$" ? "" : unit}</span>
        ${advanced ? "" : `<input type="range" aria-label="${name}" ${attributes} />`}
        ${note ? `<p class="quiet" id="${id}-note">${note}</p>` : ""}
      </div>`;
}

const CONDITIONS = /unused and in (?:its|their) original packaging/;

/** The sentence with the mistake, the conditions marked, and the full reply one tap away. */
function renderMissedReply(reply: string): string {
  const sentence = reply.split(/(?<=[.!?])\s+/).find((s) => CONDITIONS.test(s));
  if (!sentence) throw new Error("renderMissedReply: the reply doesn't list the return conditions");
  return `
    <blockquote>
      <p>${escapeHtml(sentence).replace(CONDITIONS, "<mark>$&</mark>")}</p>
      <details><summary>Full reply</summary><p>${escapeHtml(reply)}</p></details>
    </blockquote>`;
}

const label = (policy: Policy) => (policy.exploratory ? `${policy.name}* (exploratory)` : policy.name);
/** Large totals are shortened so the five columns still fit across a phone. */
const tableUsd = (n: number) =>
  n < 100_000 ? usd(n) : `$${n.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 1 })}`;
const count = (n: number) => (n === 2 ? "two" : String(n));
const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

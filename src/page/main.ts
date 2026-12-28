// Redraws the results when an input changes. The first draw is already in the HTML.
import data from "virtual:dataset";
import { resample } from "../resample";
import { applyInput, CONTROLS, DEFAULT_SCENARIO } from "./controls";
import { renderAnswer, renderChart, renderTable } from "./render";
import { computeResults } from "./results";

const samples = resample(data);
const form = document.querySelector<HTMLFormElement>("#inputs")!;
const fields = [...form.querySelectorAll<HTMLInputElement>("[data-input]")];
let scenario = DEFAULT_SCENARIO;
let drawing = 0;

function draw() {
  cancelAnimationFrame(drawing);
  drawing = requestAnimationFrame(() => {
    const results = computeResults(data, samples, scenario);
    document.querySelector("#answer")!.innerHTML = renderAnswer(results, scenario);
    document.querySelector("#chart")!.innerHTML = renderChart(results);
    document.querySelector("#table")!.innerHTML = renderTable(results);
  });
}

/** Shows the current value in every box and slider except the one being typed in. */
function syncFields(except?: HTMLInputElement) {
  for (const field of fields) {
    if (field === except) continue;
    field.value = String(CONTROLS.find((c) => c.id === field.dataset.input)!.get(scenario));
    field.removeAttribute("aria-invalid");
  }
}

form.addEventListener("input", ({ target }) => {
  const field = target as HTMLInputElement;
  const next = applyInput(scenario, field.dataset.input!, field.value);
  // Half-typed or out-of-range text leaves the results alone.
  field.setAttribute("aria-invalid", String(!next));
  if (!next) return;
  scenario = next;
  syncFields(field);
  draw();
});

// Leaving a box puts back the last value that was used.
form.addEventListener("change", () => syncFields());

form.addEventListener("reset", (event) => {
  event.preventDefault();
  scenario = DEFAULT_SCENARIO;
  syncFields();
  draw();
});

form.addEventListener("submit", (event) => event.preventDefault());

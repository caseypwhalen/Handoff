// The eight inputs a reader can change, in the units they see.
import { DEFAULT_INPUTS, type Inputs } from "../costs";

export type Scenario = Inputs & {
  /** Replies a month. Only scales the monthly total. */
  monthlyVolume: number;
};

export const DEFAULT_SCENARIO: Scenario = { ...DEFAULT_INPUTS, monthlyVolume: 10_000 };

export type Control = {
  id: string;
  label: string;
  unit: "$" | "%" | "replies";
  min: number;
  max: number;
  step: number;
  /** Always visible with a slider, or a number box under "Advanced assumptions". */
  advanced: boolean;
  note?: string;
  get: (s: Scenario) => number;
  set: (s: Scenario, value: number) => Scenario;
};

/** Drops floating-point noise but keeps the decimals someone typed. */
const percent = (share: number) => Number((share * 100).toFixed(6));

export const CONTROLS: readonly Control[] = [
  {
    id: "defect-rate", label: "Replies with a defect", unit: "%", min: 1, max: 30, step: 1, advanced: false,
    get: (s) => percent(s.defectRate),
    set: (s, v) => ({ ...s, defectRate: v / 100 }),
  },
  {
    id: "review-cost", label: "Cost per human review", unit: "$", min: 0.1, max: 20, step: 0.1, advanced: false,
    get: (s) => s.reviewCost,
    set: (s, v) => ({ ...s, reviewCost: v }),
  },
  {
    id: "major-cost", label: "Cost of a shipped major defect", unit: "$", min: 0, max: 500, step: 1, advanced: false,
    get: (s) => s.defectCost.major,
    set: (s, v) => ({ ...s, defectCost: { ...s.defectCost, major: v } }),
  },
  {
    id: "critical-cost", label: "Cost of a shipped critical defect", unit: "$", min: 0, max: 100_000, step: 1, advanced: true,
    get: (s) => s.defectCost.critical,
    set: (s, v) => ({ ...s, defectCost: { ...s.defectCost, critical: v } }),
  },
  {
    id: "minor-cost", label: "Cost of a shipped minor defect", unit: "$", min: 0, max: 1000, step: 1, advanced: true,
    get: (s) => s.defectCost.minor,
    set: (s, v) => ({ ...s, defectCost: { ...s.defectCost, minor: v } }),
  },
  {
    id: "audit-rate", label: "Audit rate", unit: "%", min: 0, max: 100, step: 1, advanced: true,
    note: "Share of the replies a policy would ship that a human checks before release.",
    get: (s) => percent(s.auditRate),
    set: (s, v) => ({ ...s, auditRate: v / 100 }),
  },
  {
    id: "catch-rate", label: "Reviewer catch rate", unit: "%", min: 0, max: 100, step: 1, advanced: true,
    note: "100% is an assumption, not a measurement.",
    get: (s) => percent(s.catchRate),
    set: (s, v) => ({ ...s, catchRate: v / 100 }),
  },
  {
    id: "monthly-volume", label: "Monthly volume", unit: "replies", min: 1, max: 100_000_000, step: 1, advanced: true,
    get: (s) => s.monthlyVolume,
    set: (s, v) => ({ ...s, monthlyVolume: v }),
  },
];

/** The scenario with one input changed, or null if the text isn't a number in range. */
export function applyInput(scenario: Scenario, id: string, text: string): Scenario | null {
  const control = CONTROLS.find((c) => c.id === id);
  if (!control) throw new Error(`applyInput: no control ${id}`);
  const value = text.trim() === "" ? NaN : Number(text);
  if (!(value >= control.min && value <= control.max)) return null;
  return control.set(scenario, value);
}

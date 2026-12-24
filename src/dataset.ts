// Joins the Spotcheck files into the scored items. Pure: takes file text, reads nothing.
import type { z } from "zod";
import { majorityVerdict, RUNS_PER_ITEM, type ItemVerdict } from "./metrics";
import { Adjudication, Item, Judgment, KeyEntry, Label, Run, type Severity, type Topic } from "./schema";

/** The text of each source file. */
export type SourceFiles = {
  items: string;
  key: string;
  labels: string;
  adjudication: string;
  haiku: JudgeFiles;
  opus: JudgeFiles;
};
export type JudgeFiles = { runs: string; meta: string };

export type JudgeName = "haiku" | "opus";

export type ScoredItem = {
  id: string;
  topic: Topic;
  customerMessage: string;
  reply: string;
  /** The defect's true severity, or null for a clean reply. */
  defect: Severity | null;
  haiku: ItemVerdict;
  opus: ItemVerdict;
};

export type Dataset = {
  /** Every item except the ambiguous ones. */
  items: ScoredItem[];
  /** USD per item judged, all three runs together. */
  judgeCostPerItem: Record<JudgeName, number>;
};

/** A judge flags an item when its verdict is fail or review. */
export function isFlagged(verdict: ItemVerdict): boolean {
  return verdict.item !== "pass";
}

export function buildDataset(files: SourceFiles): Dataset {
  const items = byId(parseJsonl(files.items, Item, "items"), (i) => i.id, "items");
  const key = byId(parseJsonl(files.key, KeyEntry, "key"), (k) => k.itemId, "key");
  const labels = byId(parseJsonl(files.labels, Label, "labels"), (l) => l.itemId, "labels");
  const adjudicated = byId(parseJsonl(files.adjudication, Adjudication, "adjudication"), (a) => a.itemId, "adjudication");
  sameIds(items, key, "key");
  sameIds(items, labels, "labels");
  for (const id of adjudicated.keys()) {
    if (!items.has(id)) throw new Error(`adjudication: ${id} is not an item`);
  }

  const haiku = readJudge(files.haiku, items, "haiku");
  const opus = readJudge(files.opus, items, "opus");

  const scored: ScoredItem[] = [];
  for (const [id, { topic, customerMessage, reply }] of items) {
    if (key.get(id)!.kind === "ambiguous") continue;
    // Truth is the label, replaced by the adjudicated result where there is one.
    const adjudication = adjudicated.get(id);
    const defect = adjudication ? adjudication.finalSeverity : labels.get(id)!.severity;
    scored.push({
      id,
      topic,
      customerMessage,
      reply,
      defect,
      haiku: haiku.verdicts.get(id)!,
      opus: opus.verdicts.get(id)!,
    });
  }
  return { items: scored, judgeCostPerItem: { haiku: haiku.costPerItem, opus: opus.costPerItem } };
}

function readJudge(files: JudgeFiles, items: Map<string, Item>, name: string) {
  const meta = byId(parseJsonl(files.meta, Run, `${name} meta`), (r) => String(r.runNumber), `${name} meta`);
  if (meta.size !== RUNS_PER_ITEM) throw new Error(`${name} meta: expected ${RUNS_PER_ITEM} runs, got ${meta.size}`);

  const judgments = byId(
    parseJsonl(files.runs, Judgment, `${name} runs`),
    (j) => `${j.itemId} run ${j.runNumber}`,
    `${name} runs`,
  );
  const runIds = new Set([...meta.values(), ...judgments.values()].map((r) => r.runId));
  if (runIds.size !== 1) throw new Error(`${name}: files mix runIds ${[...runIds].join(", ")}`);

  const byItem = new Map<string, Judgment[]>();
  for (const j of judgments.values()) byItem.set(j.itemId, [...(byItem.get(j.itemId) ?? []), j]);
  sameIds(items, byItem, `${name} runs`);

  const verdicts = new Map([...byItem].map(([id, runs]) => [id, majorityVerdict(runs)]));
  const totalCost = [...meta.values()].reduce((sum, r) => sum + r.costUsd, 0);
  // Every item was judged, ambiguous ones included, so the cost is spread over all of them.
  return { verdicts, costPerItem: totalCost / items.size };
}

function parseJsonl<S extends z.ZodType>(text: string, schema: S, name: string): z.infer<S>[] {
  return text.split("\n").flatMap((line, i) => {
    if (line.trim() === "") return [];
    const parsed = schema.safeParse(JSON.parse(line));
    if (!parsed.success) throw new Error(`${name} line ${i + 1}: ${parsed.error.message}`);
    return [parsed.data];
  });
}

function byId<T>(records: T[], id: (record: T) => string, name: string): Map<string, T> {
  const map = new Map<string, T>();
  for (const record of records) {
    if (map.has(id(record))) throw new Error(`${name}: ${id(record)} appears twice`);
    map.set(id(record), record);
  }
  return map;
}

function sameIds(expected: Map<string, unknown>, actual: Map<string, unknown>, name: string) {
  const missing = [...expected.keys()].filter((id) => !actual.has(id));
  const extra = [...actual.keys()].filter((id) => !expected.has(id));
  if (missing.length || extra.length) {
    throw new Error(`${name}: ids differ from items (missing: ${missing.join(", ")}; extra: ${extra.join(", ")})`);
  }
}

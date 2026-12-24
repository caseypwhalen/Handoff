// Reads the copied Spotcheck files from disk (Node only).
import { readFileSync } from "node:fs";
import { buildDataset, type Dataset, type JudgeFiles, type SourceFiles } from "./dataset";

const read = (path: string) => readFileSync(new URL(`../data/spotcheck/${path}`, import.meta.url), "utf8");

const readJudge = (runId: string): JudgeFiles => ({
  runs: read(`runs/${runId}.jsonl`),
  meta: read(`runs/${runId}.meta.jsonl`),
});

export function readSourceFiles(): SourceFiles {
  return {
    items: read("data/items.jsonl"),
    key: read("data/published/dev-key.jsonl"),
    labels: read("labels/dev.jsonl"),
    adjudication: read("data/published/dev-adjudication.jsonl"),
    haiku: readJudge("dev-judgeA-j1-44f8d2f8"),
    opus: readJudge("dev-judgeB-j1-d31df0b9"),
  };
}

export function loadDataset(): Dataset {
  return buildDataset(readSourceFiles());
}

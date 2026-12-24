// Spotcheck's holdout is reserved for a later experiment. None of it may enter this repo.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SKIP = new Set([".git", "node_modules", "dist", "coverage"]);

/** A holdout row carries its split, its item id, or both. */
const HOLDOUT_ROW = /"split"\s*:\s*"holdout"|holdout-\d/i;

function filesUnder(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (SKIP.has(entry.name)) return [];
    const path = join(dir, entry.name);
    return entry.isDirectory() ? filesUnder(path) : entry.isFile() ? [path] : [];
  });
}

it("no file in the repo contains a holdout row", () => {
  const files = filesUnder(ROOT);
  expect(files.some((f) => f.endsWith(join("data", "items.jsonl")))).toBe(true);
  expect(files.filter((f) => HOLDOUT_ROW.test(readFileSync(f, "utf8")))).toEqual([]);
});

it("the check recognizes a holdout row", () => {
  const id = ["holdout", "001"].join("-");
  expect(HOLDOUT_ROW.test(JSON.stringify({ id }))).toBe(true);
  expect(HOLDOUT_ROW.test(JSON.stringify({ split: "holdout" }))).toBe(true);
});

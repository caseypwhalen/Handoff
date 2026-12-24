// The six review policies: which judges each one runs, and which items it sends to a human.
import { isFlagged, type JudgeName, type ScoredItem } from "./dataset";

export type Policy = {
  id: "ship_everything" | "review_everything" | "haiku" | "opus" | "cascade" | "haiku_topic_rule";
  name: string;
  /** Written after seeing the misses. Label it wherever it appears, and never recommend it. */
  exploratory: boolean;
  sendsToHuman: (item: ScoredItem) => boolean;
  /** The judges that run on this item, and so cost money. */
  judgesRun: (item: ScoredItem) => readonly JudgeName[];
};

export const POLICIES: readonly Policy[] = [
  {
    id: "ship_everything",
    name: "Ship everything",
    exploratory: false,
    sendsToHuman: () => false,
    judgesRun: () => [],
  },
  {
    id: "review_everything",
    name: "Review everything",
    exploratory: false,
    sendsToHuman: () => true,
    judgesRun: () => [],
  },
  {
    id: "haiku",
    name: "Haiku",
    exploratory: false,
    sendsToHuman: (item) => isFlagged(item.haiku),
    judgesRun: () => ["haiku"],
  },
  {
    id: "opus",
    name: "Opus",
    exploratory: false,
    sendsToHuman: (item) => isFlagged(item.opus),
    judgesRun: () => ["opus"],
  },
  {
    // Opus runs only on Haiku's flags, so it can clear a flag but never add one.
    id: "cascade",
    name: "Cascade",
    exploratory: false,
    sendsToHuman: (item) => isFlagged(item.haiku) && isFlagged(item.opus),
    judgesRun: (item) => (isFlagged(item.haiku) ? ["haiku", "opus"] : ["haiku"]),
  },
  {
    id: "haiku_topic_rule",
    name: "Haiku + topic rule",
    exploratory: true,
    sendsToHuman: (item) => isFlagged(item.haiku) || item.topic === "returns_refunds",
    judgesRun: () => ["haiku"],
  },
];

export function policyById(id: Policy["id"]): Policy {
  return POLICIES.find((p) => p.id === id)!;
}

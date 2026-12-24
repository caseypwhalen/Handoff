// The six review policies: which items each one sends to a human.
import { isFlagged, type ScoredItem } from "./dataset";

export type Policy = {
  id: "ship_everything" | "review_everything" | "haiku" | "opus" | "cascade" | "haiku_topic_rule";
  name: string;
  /** Written after seeing the misses. Label it wherever it appears, and never recommend it. */
  exploratory: boolean;
  sendsToHuman: (item: ScoredItem) => boolean;
};

export const POLICIES: readonly Policy[] = [
  { id: "ship_everything", name: "Ship everything", exploratory: false, sendsToHuman: () => false },
  { id: "review_everything", name: "Review everything", exploratory: false, sendsToHuman: () => true },
  { id: "haiku", name: "Haiku", exploratory: false, sendsToHuman: (item) => isFlagged(item.haiku) },
  { id: "opus", name: "Opus", exploratory: false, sendsToHuman: (item) => isFlagged(item.opus) },
  {
    // Opus runs only on Haiku's flags, so it can clear a flag but never add one.
    id: "cascade",
    name: "Cascade",
    exploratory: false,
    sendsToHuman: (item) => isFlagged(item.haiku) && isFlagged(item.opus),
  },
  {
    id: "haiku_topic_rule",
    name: "Haiku + topic rule",
    exploratory: true,
    sendsToHuman: (item) => isFlagged(item.haiku) || item.topic === "returns_refunds",
  },
];

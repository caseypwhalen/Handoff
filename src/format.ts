// Number formats shared by FINDINGS.md and the page.
import type { Interval } from "./metrics";

export const pct = (share: number) => `${Math.round(share * 100)}%`;
export const usd = (n: number, digits = 0) =>
  `$${n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
export const span = ({ lower, upper }: Interval, format: (n: number) => string) =>
  upper === Infinity ? `${format(lower)} or more, no upper end` : `${format(lower)} to ${format(upper)}`;

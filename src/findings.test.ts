import { expect, it } from "vitest";
import { renderFindings } from "./findings";
import { loadDataset } from "./load";

// `npm run findings` rewrites the file. In CI a stale or missing file fails.
it("FINDINGS.md matches the code", async () => {
  await expect(renderFindings(loadDataset())).toMatchFileSnapshot("../FINDINGS.md");
});

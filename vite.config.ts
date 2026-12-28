import { defineConfig, type Plugin } from "vite";
import { loadDataset } from "./src/load";
import { renderPage } from "./src/page/render";

const DATASET = "virtual:dataset";

/**
 * Joins the Spotcheck files at build time. The page is written into index.html, so it reads
 * without JavaScript, and the script gets the joined data to recalculate from.
 */
function handoff(): Plugin {
  const data = loadDataset();
  return {
    name: "handoff",
    resolveId: (id) => (id === DATASET ? `\0${DATASET}` : undefined),
    load: (id) => (id === `\0${DATASET}` ? `export default ${JSON.stringify(data)}` : undefined),
    transformIndexHtml: (html) => html.replace("<!--page-->", () => renderPage(data)),
  };
}

// A relative base lets the built page be served from any path.
export default defineConfig({ base: "./", plugins: [handoff()] });

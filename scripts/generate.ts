/**
 * Writes new questions to a review file:
 *   npm run generate -- "Medeltidens handel" 5 2 mixed
 * Read them, then move the good ones to src/data/bank.json.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { cleanRequest, generateItems, MAX_COUNT } from "../src/core/pipeline.ts";
import { claudeModel } from "../src/server/claude.ts";

const [topic = "", count = "5", level = "2", gaps = "mixed"] = process.argv.slice(2);
const request = cleanRequest({
  topic,
  count: Number(count),
  level: Number(level),
  gaps: gaps === "mixed" ? gaps : Number(gaps),
});
if (!request) {
  console.error(`Usage: npm run generate -- "topic" [count 1-${MAX_COUNT}] [level 1-3] [gaps 1-3 or mixed]`);
  process.exit(1);
}

const result = await generateItems(request, claudeModel(), {
  onStep: (step) => console.log({ write: "Writing", check: "Checking form", review: "Solving blind" }[step]),
});
await mkdir("generated", { recursive: true });
const file = `generated/${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
await writeFile(file, JSON.stringify(result, null, 1));
console.log(`${result.accepted.length} accepted, ${result.rejected.length} rejected: ${file}`);

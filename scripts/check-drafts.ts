/** Checks the form of a file with drafts: npx tsx scripts/check-drafts.ts drafts.json */
import { readFile } from "node:fs/promises";
import type { Level } from "../src/core/types.ts";
import { validateDraft } from "../src/core/validate.ts";

const drafts = JSON.parse(await readFile(process.argv[2]!, "utf8")) as { topic: string; level: Level }[];
const gaps = [0, 0, 0];
let bad = 0;
drafts.forEach((draft, i) => {
  const result = validateDraft(draft, { id: String(i), topic: draft.topic, level: draft.level });
  if (result.ok) gaps[result.item.options[0]!.words.length - 1]!++;
  else {
    bad++;
    console.log(`Nr ${i + 1}: ${result.reason}`);
  }
});
console.log(`${drafts.length} utkast, ${bad} med formfel. Luckor: en ${gaps[0]}, två ${gaps[1]}, tre ${gaps[2]}.`);

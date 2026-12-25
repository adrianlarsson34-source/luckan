import { useMemo } from "react";
import type { Kind } from "../core/history.ts";
import type { WordResults } from "../core/words.ts";
import { firstReadingTries, QUANT_RESULTS_KEY, READING_RESULTS_KEY } from "./run.ts";
import { firstTries, firstWordTries, isWordResults, useStored, WORD_RESULTS_KEY, type Progress, type Tries } from "./store.ts";

/** Results the first time each task in one part was seen. Their ids start with the name of the part. */
function firstQuantTries(results: WordResults, part: string): Tries {
  const own = Object.entries(results).filter(([id]) => id.startsWith(part));
  return { right: own.filter(([, { first }]) => first).length, total: own.length };
}

/** How it has gone in all eight subtests, and whether anything was wrong the last time. */
export function useTries(progress: Progress): { tries: Record<Kind, Tries>; missed: boolean } {
  const [words] = useStored<WordResults>(WORD_RESULTS_KEY, {}, isWordResults);
  const [reading] = useStored<WordResults>(READING_RESULTS_KEY, {}, isWordResults);
  const [quant] = useStored<WordResults>(QUANT_RESULTS_KEY, {}, isWordResults);
  return useMemo(() => ({
    tries: {
      ord: firstWordTries(words), las: firstReadingTries(reading, "las"), mek: firstTries(progress), elf: firstReadingTries(reading, "elf"),
      xyz: firstQuantTries(quant, "xyz"), kva: firstQuantTries(quant, "kva"), nog: firstQuantTries(quant, "nog"), dtk: firstQuantTries(quant, "dtk"),
    },
    missed: [words, reading, quant, progress.answers].some((answers) => Object.values(answers).some(({ last }) => !last)),
  }), [progress, words, reading, quant]);
}

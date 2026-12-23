import { useEffect, useRef } from "react";
import { dayKey, weekOf } from "../core/days.ts";
import { during, isHistory, keepToday, KINDS, type Counts, type History, type Kind } from "../core/history.ts";
import type { WordResults } from "../core/words.ts";
import { Bars } from "./Bars.tsx";
import { firstReadingTries, READING_RESULTS_KEY } from "./run.ts";
import { firstTries, firstWordTries, HISTORY_KEY, isWordResults, load, save, useStored, WORD_RESULTS_KEY, type Progress } from "./store.ts";

const WEEKS = 6;
/** With fewer answers than this, a week says little. */
const FEW = 10;
const RANGE = new Intl.DateTimeFormat("sv-SE", { day: "numeric", month: "short" });

/** Takes down each day how many questions have been right, so that the weeks can be compared later. */
export function useHistory(progress: Progress) {
  const [words] = useStored<WordResults>(WORD_RESULTS_KEY, {}, isWordResults);
  const [reading] = useStored<WordResults>(READING_RESULTS_KEY, {}, isWordResults);
  const opened = useRef(true);
  useEffect(() => {
    const tries = { ord: firstWordTries(words), las: firstReadingTries(reading, "las"), mek: firstTries(progress), elf: firstReadingTries(reading, "elf") };
    const counts = Object.fromEntries(KINDS.map((kind) => [kind, [tries[kind].right, tries[kind].total]])) as Counts;
    const before = load<History>(HISTORY_KEY, {}, isHistory);
    const after = keepToday(before, dayKey(Date.now()), counts, opened.current);
    opened.current = false;
    if (after !== before) save(HISTORY_KEY, after);
  }, [progress, words, reading]);
}

/** The share of right answers week by week, for one subtest or all of them. */
export function Weekly({ kind }: { kind?: Kind }) {
  const [history] = useStored<History>(HISTORY_KEY, {}, isHistory);
  const now = Date.now();
  const noon = (day: string) => new Date(`${day}T12:00`);
  const weeks = Array.from({ length: WEEKS }, (_, back) => weekOf(now, back))
    .map((week, back) => ({ name: back ? RANGE.formatRange(noon(week[0]!), noon(week.at(-1)!)).replaceAll(".", "") : "Den här veckan", ...(during(history, week, kind ? [kind] : KINDS) ?? { right: 0, total: 0 }) }))
    .filter(({ total }) => total > 0);
  if (!weeks.length) return null;
  const [latest, before] = weeks.filter(({ total }) => total >= FEW);
  const change = latest && before ? Math.round(100 * (latest.right / latest.total - before.right / before.total)) : null;
  return (
    <div className="paper weekly">
      <h2>Blir du bättre?</h2>
      <Bars rows={weeks} />
      <p>
        {change === null ? "Räknat på frågor du såg för första gången. När du har övat i två veckor kan du jämföra dem här." :
          change > 0 ? `Upp ${change} ${change === 1 ? "procentenhet" : "procentenheter"} jämfört med ${before!.name}. Räknat på frågor du såg för första gången.` :
          change < 0 ? `Ner ${-change} ${change === -1 ? "procentenhet" : "procentenheter"} jämfört med ${before!.name}. Det svänger ofta, särskilt med få svar.` :
          `Samma andel rätt som ${before!.name}. Räknat på frågor du såg för första gången.`}
      </p>
    </div>
  );
}

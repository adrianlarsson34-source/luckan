import { weekOf } from "../core/days.ts";
import { countOf, isHistory, QUANT_KINDS, standing, VERBAL_KINDS, type History } from "../core/history.ts";
import { decimal, estimateTogether, QUANTITATIVE, QUESTIONS, VERBAL } from "../core/scale.ts";
import { total } from "virtual:front";
import { useGoal } from "./ExamDay.tsx";
import { noon } from "./format.tsx";
import { ENOUGH, HISTORY_KEY, useStored } from "./store.ts";

const WEEKS = 8;
const DAY = new Intl.DateTimeFormat("sv-SE", { day: "numeric", month: "short" });

/** How the estimated score for one half of the exam has moved, as it stood at the end of each week. */
export function Forecast({ quant = false }: { quant?: boolean }) {
  const [history] = useStored<History>(HISTORY_KEY, {}, isHistory);
  const { level: goal } = useGoal(total);
  const now = Date.now();
  const weeks = Array.from({ length: WEEKS }, (_, i) => WEEKS - 1 - i).flatMap((back) => {
    const last = weekOf(now, back).at(-1)!;
    const counts = standing(history, last);
    const parts = counts ? (quant ? QUANT_KINDS : VERBAL_KINDS).map((kind) => ({ right: countOf(counts, kind)[0], total: countOf(counts, kind)[1], size: QUESTIONS[kind] })).filter((part) => part.total >= ENOUGH) : [];
    return parts.length > 1 ? [{ name: back ? DAY.format(noon(last)).replace(".", "") : "Nu", score: estimateTogether(parts, quant ? QUANTITATIVE : VERBAL).score }] : [];
  });
  if (weeks.length < 2) return null;
  const [first, last] = [weeks[0]!.score, weeks.at(-1)!.score];
  return (
    <div className="paper forecast">
      <h2>Din nivå vecka för vecka</h2>
      <ol>
        {weeks.map(({ name, score }) => (
          <li key={name}><b>{decimal(score)}</b><i aria-hidden="true"><i style={{ height: `${Math.max(2, score * 50)}%` }} /></i><span>{name}</span></li>
        ))}
      </ol>
      <p>
        {last > first ? `Från ${decimal(first)} till ${decimal(last)}.` : last < first ? `Från ${decimal(first)} till ${decimal(last)}. Den kan sjunka när du börjar med en ny del.` : `Du ligger kvar på ${decimal(last)}.`}
        {!quant && goal > 0 && (last >= goal ? ` Ditt mål är ${decimal(goal)}, och dit har du nått.` : ` Ditt mål är ${decimal(goal)}.`)}
        {" "}Det är en uppskattning av den {quant ? "kvantitativa" : "verbala"} delen, räknad på alla frågor du dittills hade sett för första gången.
      </p>
    </div>
  );
}

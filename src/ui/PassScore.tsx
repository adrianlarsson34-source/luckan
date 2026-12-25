import type { Task } from "../core/reading.ts";
import { decimal, estimate, VERBAL, type QUANTITATIVE } from "../core/scale.ts";
import { passLimit, rightByPart, secondsOf, sum, type Run } from "./run.ts";
import { rangeText } from "./Scale.tsx";
import { clock } from "./session.ts";

/** The result of a whole test, verbal or quantitative, with what it would mean on the real one. */
export function PassScore<Part extends Task["part"]>({ parts, norm, practice, run, tasks }: {
  parts: readonly { id: Part; name: string; count: number }[];
  norm: typeof VERBAL | typeof QUANTITATIVE;
  /** Where each subtest is practised on its own. */
  practice: Record<Part, string>;
  run: Run;
  tasks: Task[];
}) {
  const right = rightByPart(parts, tasks, run);
  /** Which parts the visitor chose, and whether anything was answered in them. */
  const asked = parts.map(({ id }) => tasks.some((task) => task.part === id));
  const answered = parts.map(({ id }) => tasks.some((task, i) => task.part === id && run.picks[i] !== null));
  const seconds = secondsOf(run, run.finishedAt ?? 0);
  // A word that went wrong is now in the repetition.
  const missed = tasks.filter((task, i) => task.word && run.picks[i] !== null && run.picks[i] !== task.answer).length;
  // A part that was skipped says nothing about what the visitor can do.
  const shares = parts.map(({ count }, i) => right[i]! / count);
  const least = Math.min(...shares.filter((_, i) => answered[i]));
  const weak = parts.filter((_, i) => answered[i] && shares[i] === least);
  const total = sum(right);
  const guess = estimate(total, tasks.length, norm);
  const kind = norm === VERBAL ? "verbala" : "kvantitativa";
  return (
    <div className="level" role="status">
      <strong><small>ca </small>{decimal(guess.score)}</strong>
      <div>
        <p><b>{total} av {tasks.length} rätt på {clock(seconds)}.</b> {seconds >= passLimit(run) && "Tiden tog slut, så passet lämnades in. "}Ungefär så mycket motsvarar det i normerad poäng med tabellen från {norm.name}.{rangeText(guess)} {asked.every(Boolean) ? `På riktiga provet räknas två ${kind} pass ihop.` : `Det gäller om hela ${kind} delen gick lika bra.`}</p>
        <ul className="by-part">{parts.map(({ id, name, count }, i) => asked[i] && <li key={id}><span>{name}</span> <b>{right[i]} av {count}</b></li>)}</ul>
        {weak.length === 1 && least < 1 && answered.filter(Boolean).length > 1 && <p>Du har mest att vinna på <a href={`#${practice[weak[0]!.id]}`}>{weak[0]!.name}</a>.</p>}
        {missed > 0 && <p>{missed === 1 ? "Ordet du missade ligger" : `De ${missed} ord du missade ligger`} nu bland <a href="#ordkort">dina repetitioner</a>.</p>}
      </div>
    </div>
  );
}

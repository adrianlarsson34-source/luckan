import { dayKey, type Days } from "../core/days.ts";
import { longestRow } from "../core/milestones.ts";

const NAMES = ["måndag", "tisdag", "onsdag", "torsdag", "fredag", "lördag", "söndag"];

/** The days in a row, with this week as seven gaps. It is the first thing a returning visitor sees. */
export function Row({ active, row }: { active: Days; row: number }) {
  const now = new Date();
  const today = (now.getDay() + 6) % 7;
  const week = NAMES.map((name, i) => ({ name, done: Boolean(active[dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + i - today, 12).getTime())]) }));
  const longest = longestRow(active);
  const text = week[today]!.done
    ? row === 1 ? "Bra start. Kom tillbaka i morgon, så blir det 2." : `Du har övat i dag. Kom tillbaka i morgon, så blir det ${row + 1}.`
    : row ? `Öva i dag, så blir det ${row + 1}.` : `Börja om i dag.${longest > 1 ? ` Din längsta svit är ${longest} dagar.` : ""}`;
  return (
    <a className="week-row" href="#start/i-dag">
      <b><span>{row}</span> {row === 1 ? "dag" : "dagar"}<br />i rad</b>
      <ol aria-label="Dagar du har övat den här veckan">
        {week.map(({ name, done }, i) => (
          <li key={name} className={[done && "done", i === today && "now"].filter(Boolean).join(" ") || undefined}>
            <span aria-hidden="true">{name[0]!.toUpperCase()}</span><span className="sr">{name}{done ? ", övat" : ""}</span>
          </li>
        ))}
      </ol>
      <small>{text}</small>
    </a>
  );
}

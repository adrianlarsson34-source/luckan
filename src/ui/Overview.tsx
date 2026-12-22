import { calendar, daysInRow, withTraces, type Days } from "../core/days.ts";
import { PART_QUESTIONS } from "../core/scale.ts";
import type { Part } from "./Scale.tsx";
import { DAYS_KEY, ENOUGH, isDays, useStored, type Tries } from "./store.ts";

const WEEKS = 5;
const shade = (count: number) => (count === 0 ? "" : count < 10 ? "some" : count < 40 ? "more" : "most");
const answers = (count: number) => (count === 1 ? "1 svar" : `${count.toLocaleString("sv-SE")} svar`);

/** The days the visitor has practised, whatever they practised. `times` are traces from before the days were counted. */
export function PractiseDays({ times }: { times: readonly number[] }) {
  const [saved] = useStored<Days>(DAYS_KEY, {}, isDays);
  const now = Date.now();
  const days = withTraces(saved, times);
  const weeks = calendar(days, now, WEEKS);
  const shown = weeks.flat();
  const active = shown.filter(({ count }) => count).length;
  const week = weeks.at(-1)!.reduce((sum, { count }) => sum + (count ?? 0), 0);
  const row = daysInRow(days, now);
  return (
    <div className="paper practised">
      <h2>Dagar du har övat</h2>
      <div className="calendar" role="img" aria-label={`Du har övat ${active} dagar de senaste ${WEEKS} veckorna.`}>
        {["M", "T", "O", "T", "F", "L", "S"].map((name, i) => <small key={i}>{name}</small>)}
        {shown.map(({ day, count }) => <i key={day} title={count === null ? undefined : `${day}: ${answers(count)}`} className={count === null ? "later" : shade(count)} />)}
      </div>
      <ul className="facts">
        <li><b>{row}</b> <span>{row === 1 ? "dag i rad" : "dagar i rad"}</span></li>
        <li><b>{active}</b> <span>{active === 1 ? "dag" : "dagar"} på {WEEKS} veckor</span></li>
        <li><b>{week.toLocaleString("sv-SE")}</b> <span>svar den här veckan</span></li>
      </ul>
    </div>
  );
}

export interface PartTries { id: Part; name: string; tries: Tries; href: string }

/** The four subtests side by side, as the number of right answers to expect on a real test, and where most is to be gained. */
export function Compared({ parts, show }: { parts: PartTries[]; show(part: Part): void }) {
  const expected = ({ right, total }: Tries) => Math.round((right / total) * PART_QUESTIONS);
  const known = parts.filter(({ tries }) => tries.total >= ENOUGH);
  const [weakest] = known.toSorted((a, b) => a.tries.right / a.tries.total - b.tries.right / b.tries.total);
  const even = known.length > 1 && known.every(({ tries }) => expected(tries) === expected(weakest!.tries));
  return (
    <div className="paper compared">
      <h2>Så många rätt av {PART_QUESTIONS} skulle du få</h2>
      <p>Räknat på hur det gick första gången du såg varje fråga. Tryck på ett delprov för att se mer.</p>
      <ul>
        {parts.map(({ id, name, tries }) => {
          const enough = tries.total >= ENOUGH;
          return (
            <li key={id}>
              <button type="button" className={known.length > 1 && !even && weakest?.id === id ? "bar weakest" : "bar"} onClick={() => show(id)}>
                <span>{name}</span>
                <i><b style={{ width: enough ? `${(100 * tries.right) / tries.total}%` : 0 }} /></i>
                <span>{enough ? `ca ${expected(tries)}` : `${ENOUGH - tries.total} svar till`}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {known.length > 1 && !even && <p><b>Du har mest att vinna på {weakest!.name}.</b> Varje delprov har lika många frågor, så det är lättast att höja poängen där du missar mest.</p>}
      {known.length > 1 && !even && <a className="main" href={weakest!.href}>Öva {weakest!.name}</a>}
    </div>
  );
}

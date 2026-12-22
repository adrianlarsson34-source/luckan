import { useState } from "react";
import { dayKey, daysInRow, monthOf, monthsTo, thisWeek, withTraces, type Days } from "../core/days.ts";
import { useExam } from "./ExamDay.tsx";
import { PART_QUESTIONS } from "../core/scale.ts";
import type { Part } from "./Scale.tsx";
import { DAYS_KEY, ENOUGH, isDays, useStored, type Tries } from "./store.ts";

const shade = (count: number) => (count === 0 ? "" : count < 10 ? "n1" : count < 40 ? "n2" : "n3");
const number = (value: number) => value.toLocaleString("sv-SE");

/** A month at a time with the answers given each day, whatever was practised. `times` are traces from before the days were counted. */
export function PractiseDays({ times }: { times: readonly number[] }) {
  const [saved] = useStored<Days>(DAYS_KEY, {}, isDays);
  const { day: exam } = useExam();
  const [offset, setOffset] = useState(0);
  const now = Date.now();
  const today = dayKey(now);
  const days = withTraces(saved, times);
  const { first, before, days: shown } = monthOf(days, now, offset);
  const name = new Date(first).toLocaleDateString("sv-SE", { month: "long", year: "numeric" });
  const active = shown.filter(({ count }) => count).length;
  // A day that is only known from traces has no number of its own.
  const given = shown.reduce((sum, { day }) => sum + (saved[day] ?? 0), 0);
  const row = daysInRow(days, now);
  const oldest = Math.min(0, ...Object.keys(days).map((day) => monthsTo(day, now)));
  const newest = exam ? Math.max(0, monthsTo(exam, now)) : 0;
  return (
    <div className="paper practised">
      <header>
        <h2>Dagar du har övat</h2>
        <div className="month">
          <button type="button" className="quiet" aria-label="Föregående månad" disabled={offset <= oldest} onClick={() => setOffset(offset - 1)}>‹</button>
          <b aria-live="polite">{name}</b>
          <button type="button" className="quiet" aria-label="Nästa månad" disabled={offset >= newest} onClick={() => setOffset(offset + 1)}>›</button>
        </div>
      </header>
      <div className="calendar" role="img" aria-label={`${name}: du har övat ${active} ${active === 1 ? "dag" : "dagar"} och gett ${number(given)} svar.`}>
        {["mån", "tis", "ons", "tors", "fre", "lör", "sön"].map((day) => <small key={day}>{day}</small>)}
        {shown.map(({ day, count }, i) => (
          <i
            key={day}
            className={[count === null ? "later" : shade(count), day === today && "is-now", day === exam && "is-exam"].filter(Boolean).join(" ")}
            style={i ? undefined : { gridColumnStart: before + 1 }}
          >
            <span>{i + 1}</span>
            {day === exam ? <b>Prov</b> : count ? <b className={count > 999 ? "long" : undefined}>{saved[day] ?? "✓"}</b> : null}
          </i>
        ))}
      </div>
      <p>Siffran i rutan är antal svar den dagen. Ju mer du övar, desto starkare färg.</p>
      <ul className="facts">
        <li><b>{row}</b> <span>{row === 1 ? "dag i rad" : "dagar i rad"}</span></li>
        <li><b>{active}</b> <span>{active === 1 ? "dag" : "dagar"} i {new Date(first).toLocaleDateString("sv-SE", { month: "long" })}</span></li>
        <li><b>{number(given)}</b> <span>svar i {new Date(first).toLocaleDateString("sv-SE", { month: "long" })}</span></li>
        <li><b>{number(thisWeek(saved, now))}</b> <span>svar den här veckan</span></li>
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

import { useEffect, useState } from "react";
import { addAnswers, dayKey, daysInRow, duration, durationShort, durationText, monthOf, monthsTo, sumOf, TIMED_SINCE, weekOf, withTraces, type Days } from "../core/days.ts";
import type { Deck } from "../core/memory.ts";
import { fillOldTime } from "./days.ts";
import { useExam } from "./ExamDay.tsx";
import { Milestones } from "./Milestones.tsx";
import { DAYS_KEY, isDays, isDeck, MEMORY_KEY, TIME_KEY, useStored, type Progress } from "./store.ts";
import { Why } from "./Why.tsx";

const number = (value: number) => value.toLocaleString("sv-SE");
const WEEKS = 8;
const RANGE = new Intl.DateTimeFormat("sv-SE", { day: "numeric", month: "short" });

/** What the calendar can show. `steps` is where the colour gets stronger. */
const SHOWN = {
  time: { name: "Tid", steps: [15 * 60, 60 * 60], text: durationShort, help: "Siffran är timmar och minuter, så 1:30 är en och en halv timme." },
  answers: { name: "Svar", steps: [10, 40], text: number, help: "Siffran är hur många frågor och ordkort du svarade på." },
  words: { name: "Nya ord", steps: [10, 40], text: number, help: "Siffran är hur många nya ord som lades till bland dina repetitioner." },
} as const;
type Shown = keyof typeof SHOWN;

/** How much the visitor has practised. How well it went is on the other page of the statistics. */
export function Study({ progress }: { progress: Progress }) {
  const [answers] = useStored<Days>(DAYS_KEY, {}, isDays);
  const [seconds] = useStored<Days>(TIME_KEY, {}, isDays);
  const [deck] = useStored<Deck>(MEMORY_KEY, {}, isDeck);
  useEffect(fillOldTime, []);
  const now = Date.now();
  const cards = Object.values(deck);
  const words = cards.reduce<Days>((all, { added }) => addAnswers(all, added), {});
  // Visitors from before the days were counted have left traces of when they practised.
  const active = withTraces(answers, [...cards.flatMap(({ added, last_review }) => [added, last_review]), ...progress.exams.map(({ at }) => at)]);
  // A short look at a page without an answer is not a day of practice.
  const time = Object.fromEntries(Object.entries(seconds).filter(([day, spent]) => spent >= 60 || active[day]));
  const today = time[dayKey(now)] ?? 0;
  const row = daysInRow(active, now);
  return (
    <section className="page stats">
      <h1>Din studietid</h1>
      <div className="level">
        <strong>{duration(today).map(([value, unit]) => <span key={unit}>{value}<small> {unit} </small></span>)}</strong>
        <p><b>Så länge har du övat i dag.</b> {durationText(sumOf(time, weekOf(now)))} den här veckan. {row > 1 && `Du har övat ${row} dagar i rad. En vilodag i veckan bryter inte raden.`}</p>
      </div>
      <Calendar numbers={{ time, answers, words }} active={active} now={now} />
      <Milestones active={active} time={time} answers={answers} deck={deck} />
      <Weeks numbers={{ time, answers, words }} active={active} now={now} />
      <Why title="Hur räknas tiden?" part="klockan">Klockan går medan du övar och har sidan framme. Rör du inget på tre minuter stannar den, så att tiden stämmer även om du går ifrån.</Why>
    </section>
  );
}

interface Practised { numbers: Record<Shown, Days>; /** Days with any kind of practice. */ active: Days; now: number }

/** A month at a time with the time, the answers or the new words of each day. */
function Calendar({ numbers, active, now }: Practised) {
  const { day: exam } = useExam();
  const [offset, setOffset] = useState(0);
  const [shown, setShown] = useState<Shown>("time");
  const { steps, text, help } = SHOWN[shown];
  const saved = numbers[shown];
  const today = dayKey(now);
  const { first, before, days } = monthOf(active, now, offset);
  const month = new Date(first).toLocaleDateString("sv-SE", { month: "long" });
  const name = new Date(first).toLocaleDateString("sv-SE", { month: "long", year: "numeric" });
  const practised = days.filter(({ count }) => count).length;
  const keys = days.map(({ day }) => day);
  const oldest = Math.min(0, ...Object.keys(active).map((day) => monthsTo(day, now)));
  const newest = exam ? Math.max(0, monthsTo(exam, now)) : 0;
  // Days without a number of their own, from before it was counted.
  const unknown = shown !== "words" && days.some(({ day, count }) => count && !saved[day]);
  const guessed = shown === "time" && days.some(({ day }) => day < TIMED_SINCE && saved[day]);
  const shade = (value: number) => (value === 0 ? "" : value < steps[0] ? "n1" : value < steps[1] ? "n2" : "n3");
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
      <div className="switch" role="group" aria-label="Vad ska kalendern visa?">
        {(Object.keys(SHOWN) as Shown[]).map((id) => (
          <button key={id} type="button" aria-pressed={shown === id} onClick={() => setShown(id)}>{SHOWN[id].name}</button>
        ))}
      </div>
      <div className="calendar" role="img" aria-label={`${name}: du har övat ${practised} ${practised === 1 ? "dag" : "dagar"}, ${durationText(sumOf(numbers.time, keys))}.`}>
        {["mån", "tis", "ons", "tors", "fre", "lör", "sön"].map((day) => <small key={day}>{day}</small>)}
        {days.map(({ day, count }, i) => {
          const value = saved[day] ?? 0;
          const label = value ? `${shown === "time" && day < TIMED_SINCE ? "~" : ""}${text(value)}` : count && shown !== "words" ? "✓" : null;
          return (
            <i
              key={day}
              className={[count === null ? "later" : shade(value) || (label ? "n1" : ""), day === today && "is-now", day === exam && "is-exam"].filter(Boolean).join(" ")}
              style={i ? undefined : { gridColumnStart: before + 1 }}
            >
              <span>{i + 1}</span>
              {day === exam ? <b>Prov</b> : label && <b className={label.length > 3 ? "long" : undefined}>{label}</b>}
            </i>
          );
        })}
      </div>
      <p>{help}{guessed && " Tecknet ~ betyder ungefär. Före den 23 december mättes inte tiden, så den är uppskattad efter när du svarade och kan vara för låg."}{unknown && " En bock är en dag då du övade innan det räknades."}</p>
      <ul className="facts">
        <li><b>{practised}</b> <span>{practised === 1 ? "dag" : "dagar"} i {month}</span></li>
        <li><b>{durationText(sumOf(numbers.time, keys))}</b></li>
        <li><b>{number(sumOf(numbers.answers, keys))}</b> <span>svar</span></li>
        <li><b>{number(sumOf(numbers.words, keys))}</b> <span>nya ord</span></li>
      </ul>
    </div>
  );
}

/** The latest weeks beside each other, from the first one with any practice. */
function Weeks({ numbers, active, now }: Practised) {
  const weeks = Array.from({ length: WEEKS }, (_, back) => weekOf(now, back));
  const first = weeks.findLastIndex((week) => sumOf(active, week) > 0);
  const noon = (day: string) => new Date(`${day}T12:00`);
  if (first < 0) return null;
  return (
    <div className="paper">
      <h2>Vecka för vecka</h2>
      <table className="weeks">
        <thead><tr><th scope="col">Vecka</th><th scope="col">Tid</th><th scope="col">Svar</th><th scope="col">Nya ord</th></tr></thead>
        <tbody>
          {weeks.slice(0, first + 1).map((week, back) => (
            <tr key={week[0]}>
              <th scope="row">{back === 0 ? "Den här veckan" : RANGE.formatRange(noon(week[0]!), noon(week.at(-1)!)).replaceAll(".", "")}</th>
              <td>{sumOf(numbers.time, week) ? durationShort(sumOf(numbers.time, week)) : "–"}</td>
              <td>{number(sumOf(numbers.answers, week))}</td>
              <td>{number(sumOf(numbers.words, week))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

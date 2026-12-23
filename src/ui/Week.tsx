import { useState } from "react";
import { addAnswers, durationText, practisedTime, sumOf, weekOf, withTraces, duration, type Days } from "../core/days.ts";
import { during, isHistory, KINDS, type History, type Kind } from "../core/history.ts";
import type { Deck } from "../core/memory.ts";
import type { WordResults } from "../core/words.ts";
import { firstReadingTries, READING_RESULTS_KEY } from "./run.ts";
import { DAYS_KEY, ENOUGH, FIRST_TARGETS, firstTries, firstWordTries, HISTORY_KEY, isDays, isDeck, isHidden, isTargets, isWordResults, MEMORY_KEY, TARGETS_KEY, TIME_KEY, useStored, WEEK_KEY, WORD_RESULTS_KEY, type Progress } from "./store.ts";

/** With fewer answers than this, a week can't be compared with another. */
const FEW = 10;
const RANGE = new Intl.DateTimeFormat("sv-SE", { day: "numeric", month: "short" });
const noon = (day: string) => new Date(`${day}T12:00`);
const list = new Intl.ListFormat("sv");
const number = (value: number) => value.toLocaleString("sv-SE");
const NAMES: Record<Kind, { name: string; spoken: string; href: string }> = {
  ord: { name: "Ord", spoken: "ord", href: "#ordtest" }, las: { name: "Läs", spoken: "läsning", href: "#las" }, mek: { name: "MEK", spoken: "MEK", href: "#trana" }, elf: { name: "ELF", spoken: "ELF", href: "#elf" },
};
/** #veckan/forra opens the week before. */
const LAST = "forra";

function useDays() {
  const [answers] = useStored<Days>(DAYS_KEY, {}, isDays);
  const [seconds] = useStored<Days>(TIME_KEY, {}, isDays);
  const [deck] = useStored<Deck>(MEMORY_KEY, {}, isDeck);
  const cards = Object.values(deck);
  const active = withTraces(answers, cards.flatMap(({ added, last_review }) => [added, last_review]));
  return { answers, active, time: practisedTime(seconds, active), words: cards.reduce<Days>((all, { added }) => addAnswers(all, added), {}) };
}

/** Tells on the start page that last week's summary is ready, until it has been opened. */
export function WeekReady() {
  const { active } = useDays();
  const [seen] = useStored<string>(WEEK_KEY, "", isHidden);
  const now = Date.now();
  if (seen === weekOf(now)[0] || !sumOf(active, weekOf(now, 1))) return null;
  return <p className="week-ready"><b>Förra veckan är klar.</b> <a href={`#veckan/${LAST}`}>Se hur det gick</a></p>;
}

/** One week in short: how long, what went better, and what to practise next. */
export function WeekPage({ progress }: { progress: Progress }) {
  const now = Date.now();
  const monday = weekOf(now)[0]!;
  const [back, setBack] = useState(() => (location.hash.endsWith(`/${LAST}`) ? 1 : 0));
  const [seen, setSeen] = useStored<string>(WEEK_KEY, "", isHidden);
  if (back === 1 && seen !== monday) queueMicrotask(() => setSeen(monday));
  const { answers, active, time, words } = useDays();
  const [{ hours }] = useStored(TARGETS_KEY, FIRST_TARGETS, isTargets);
  const [history] = useStored<History>(HISTORY_KEY, {}, isHistory);
  const week = weekOf(now, back);
  const spent = sumOf(time, week);
  const days = week.filter((day) => active[day]).length;
  const oldest = Object.keys(active).sort()[0] ?? monday;
  const goal = hours * 3600;
  const rows = KINDS.map((kind) => {
    const [here, before] = [during(history, week, [kind]), during(history, weekOf(now, back + 1), [kind])];
    const share = (tries: typeof here) => (tries && tries.total >= FEW ? Math.round((100 * tries.right) / tries.total) : null);
    return { kind, ...NAMES[kind], right: here?.right ?? 0, total: here?.total ?? 0, share: share(here), before: share(before) };
  }).filter(({ total }) => total > 0);
  const compared = rows.filter(({ share, before }) => share !== null && before !== null);
  const better = compared.filter(({ share, before }) => share! > before!).map(({ name }) => name);
  const worse = compared.filter(({ share, before }) => share! < before!).map(({ name }) => name);
  return (
    <section className="page stats">
      <h1>Din vecka</h1>
      <div className="month">
        <button type="button" className="quiet" aria-label="Föregående vecka" disabled={week[0]! <= oldest} onClick={() => setBack(back + 1)}>‹</button>
        <b aria-live="polite">{back === 0 ? "Den här veckan" : RANGE.formatRange(noon(week[0]!), noon(week.at(-1)!)).replaceAll(".", "")}</b>
        <button type="button" className="quiet" aria-label="Nästa vecka" disabled={back === 0} onClick={() => setBack(back - 1)}>›</button>
      </div>
      <div className="level">
        <strong>{duration(spent).map(([value, unit]) => <span key={unit}>{value}<small> {unit} </small></span>)}</strong>
        <p>
          <b>{back ? "Så länge pluggade du." : "Så länge har du pluggat hittills."}</b>{" "}
          {spent >= goal ? `Det är mer än ditt mål på ${hours} ${hours === 1 ? "timme" : "timmar"}. Bra jobbat!` : `Det är ${Math.floor((100 * spent) / goal)} % av ditt mål på ${hours} ${hours === 1 ? "timme" : "timmar"}.`}
        </p>
      </div>
      <ul className="facts">
        <li><b>{days}</b> <span>{days === 1 ? "dag med övning" : "dagar med övning"}</span></li>
        <li><b>{number(sumOf(answers, week))}</b> <span>svar</span></li>
        <li><b>{number(sumOf(words, week))}</b> <span>nya ord</span></li>
      </ul>
      <div className="paper week-parts">
        <h2>Så gick det</h2>
        {rows.length ? (
          <ul>
            {rows.map(({ kind, name, right, total, share, before }) => (
              <li key={kind}>
                <b>{name}</b>
                <span>{right} av {total} rätt</span>
                <small>{share === null ? `Minst ${FEW} svar behövs för att jämföra` : before === null ? "Inget att jämföra med veckan före" : share > before ? `Bättre: från ${before} till ${share} %` : share < before ? `Sämre: från ${before} till ${share} %` : `Lika bra som veckan före, ${share} %`}</small>
              </li>
            ))}
          </ul>
        ) : <p>{back ? "Du svarade inte på några nya frågor den veckan." : "Du har inte svarat på några nya frågor än den här veckan."}</p>}
        {better.length > 0 && <p><b>{list.format(better)} gick bättre än veckan före.</b>{worse.length > 0 && ` ${list.format(worse)} gick sämre, men det kan svänga mycket från vecka till vecka.`}</p>}
        {rows.length > 0 && <p>Här räknas bara frågor du såg för första gången.</p>}
      </div>
      {back < 2 && <Next progress={progress} left={goal - spent} daysLeft={back ? 0 : 8 - week.length} hours={hours} />}
    </section>
  );
}

/** Up to three things to do next, from how it has gone so far. */
function Next({ progress, left, daysLeft, hours }: { progress: Progress; /** Seconds left to the goal for the week. */ left: number; /** With today. Zero for a week that is over. */ daysLeft: number; hours: number }) {
  const [words] = useStored<WordResults>(WORD_RESULTS_KEY, {}, isWordResults);
  const [reading] = useStored<WordResults>(READING_RESULTS_KEY, {}, isWordResults);
  const tries = { ord: firstWordTries(words), las: firstReadingTries(reading, "las"), mek: firstTries(progress), elf: firstReadingTries(reading, "elf") };
  const known = KINDS.filter((kind) => tries[kind].total >= ENOUGH).toSorted((a, b) => tries[a].right / tries[a].total - tries[b].right / tries[b].total);
  const untried = KINDS.find((kind) => !tries[kind].total);
  const some = [...Object.values(words), ...Object.values(reading), ...Object.values(progress.answers)].some(({ last }) => !last);
  const steps = [
    known.length > 1 && { ...NAMES[known[0]!], head: `Öva mest på ${NAMES[known[0]!].spoken}`, text: "Där har du lägst andel rätt hittills, så där finns mest att vinna." },
    known.length < 2 && untried && { ...NAMES[untried], head: `Prova ${NAMES[untried].spoken}`, text: "Den delen har du inte övat på än." },
    some && { href: "#fel", head: "Gör om dina fel", text: "Alla uppgifter du har missat ligger på ett ställe." },
    left > 0 && daysLeft > 0 && { href: "#ordkort", head: `Plugga ${durationText(Math.ceil(left / daysLeft / 60) * 60)} om dagen`, text: `Då når du målet på ${hours} ${hours === 1 ? "timme" : "timmar"} den här veckan.` },
    left > 0 && !daysLeft && { href: "#ordkort", head: `Plugga ${durationText(Math.ceil((hours * 3600) / 7 / 60) * 60)} om dagen`, text: `Då når du målet på ${hours} ${hours === 1 ? "timme" : "timmar"} nästa gång.` },
  ].filter((step) => step !== false && step !== undefined);
  if (!steps.length) return null;
  return (
    <div className="paper week-next">
      <h2>Gör det här härnäst</h2>
      <ol>{steps.map(({ href, head, text }) => <li key={head}><a href={href}><b>{head}</b><span>{text}</span></a></li>)}</ol>
    </div>
  );
}

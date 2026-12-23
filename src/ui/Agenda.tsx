import { useEffect, useState, type CSSProperties } from "react";
import { total } from "virtual:front";
import { dayKey, daysInRow, duration, practisedTime, sumOf, weekOf, withTraces, type Days } from "../core/days.ts";
import { dueWords, finishedToday, type Deck } from "../core/memory.ts";
import { midnight } from "../core/exams.ts";
import { longestRow } from "../core/milestones.ts";
import { calendarFile, googleLink, nextAt } from "../core/reminder.ts";
import type { WordResults } from "../core/words.ts";
import { saveCalendar } from "./calendar.ts";
import { dailyDone } from "./Daily.tsx";
import { DailyWord } from "./DailyWord.tsx";
import { PaceSelect, useExam, usePace } from "./ExamDay.tsx";
import { firstReadingTries, READING_RESULTS_KEY } from "./run.ts";
import { ADDRESS } from "./share.ts";
import { LOGIN, SYNC, useAccount } from "./sync.ts";
import { CARDS_KEY, DAYS_KEY, ENOUGH, FIRST_TARGETS, firstTries, firstWordTries, isDays, isDeck, isTargets, isWordResults, MEMORY_KEY, TARGETS_KEY, TIME_KEY, useStored, WORD_RESULTS_KEY, type Progress } from "./store.ts";
import { WeekReady } from "./Week.tsx";

const QUESTIONS = [5, 10, 15, 20, 30, 40];
const WEEK_HOURS = [1, 2, 3, 4, 5, 7, 10, 15];
/** When the first part of the exam starts. */
const STARTS = "09:00";
const HOURS = Array.from({ length: 16 }, (_, i) => `${String(i + 7).padStart(2, "0")}:00`);

/** Puts a daily reminder in the visitor's own calendar, so that nothing has to be sent from here. */
function Remind() {
  const { day } = useExam();
  const [clock, setClock] = useState("19:00");
  const [told, setTold] = useState(false);
  const reminder = () => ({ from: nextAt(clock, Date.now()), until: day, address: ADDRESS });
  const save = () => {
    saveCalendar(calendarFile(reminder(), Date.now()), "luckan.ics");
    setTold(true);
  };
  return (
    <details className="remind">
      <summary>Påminn mig varje dag</summary>
      <p>Lägg en påminnelse i din egen kalender{day && ", varje dag fram till provet"}. Du tar bort den där när du vill.</p>
      <label>
        Klockan
        <select value={clock} onChange={(event) => setClock(event.target.value)}>{HOURS.map((hour) => <option key={hour}>{hour}</option>)}</select>
      </label>
      <div className="go">
        <button type="button" className="main" onClick={save}>Kalendern i mobilen eller datorn</button>
        <a className="quiet" href={googleLink(reminder())} target="_blank" rel="noopener">Google Kalender</a>
      </div>
      <p role="status">{told && "Öppna filen luckan.ics som laddades ner, så läggs påminnelsen in."}</p>
    </details>
  );
}

/** Three small things to do today, and how many days in a row the visitor has practised. */
function useAgenda(progress: Progress) {
  const [answers] = useStored<Days>(DAYS_KEY, {}, isDays);
  const [cardDays] = useStored<Days>(CARDS_KEY, {}, isDays);
  const [deck] = useStored<Deck>(MEMORY_KEY, {}, isDeck);
  const [{ questions }] = useStored(TARGETS_KEY, FIRST_TARGETS, isTargets);
  const { pace } = usePace(total, deck);
  const [results] = useStored<WordResults>(WORD_RESULTS_KEY, {}, isWordResults);
  const [reading] = useStored<WordResults>(READING_RESULTS_KEY, {}, isWordResults);
  const now = Date.now();
  const cards = Object.values(deck);
  const asked = cardDays[dayKey(now)] ?? 0;
  /** Words that need no more today, counted as on the page with the cards. */
  const finished = finishedToday(deck, now).length;
  const due = dueWords(deck, now).length;
  // Every card is also an answer, and so is the question of the day.
  const others = Math.max(0, (answers[dayKey(now)] ?? 0) - asked - Number(dailyDone()));
  const active = withTraces(answers, cards.map(({ last_review }) => last_review));
  const row = daysInRow(active, now);
  const parts = [
    { name: "ord", href: "#ordtest", tries: firstWordTries(results) },
    { name: "svensk läsning", href: "#las", tries: firstReadingTries(reading, "las") },
    { name: "MEK", href: "#trana", tries: firstTries(progress) },
    { name: "engelsk läsning", href: "#elf", tries: firstReadingTries(reading, "elf") },
  ];
  const [weakest, other] = parts.filter(({ tries }) => tries.total >= ENOUGH).toSorted((a, b) => a.tries.right / a.tries.total - b.tries.right / b.tries.total);
  const tasks = [
    { name: `Öva ${pace} ord`, href: "#ordkort", done: finished >= pace, text: `${finished >= pace ? `${finished} ord i dag` : `${finished} av ${pace} klara`}${due ? `, ${due} väntar på repetition` : ""}` },
    { name: "Lös dagens lucka", href: "#dagens", done: dailyDone(), text: dailyDone() ? "En ny kommer vid midnatt" : "En uppgift, samma för alla" },
    { name: `Gör ${questions} uppgifter`, href: weakest && other ? weakest.href : "#trana", done: others >= questions, text: others >= questions ? `${others} uppgifter i dag` : `${others} av ${questions} klara. ${weakest && other ? `Mest att vinna på ${weakest.name}` : "Börja med MEK"}` },
  ];
  const missed = [...Object.values(results), ...Object.values(reading), ...Object.values(progress.answers)].some(({ last }) => !last);
  return { missed, tasks, row, active, longest: longestRow(active), fresh: !cards.length && !Object.keys(answers).length, practised: Boolean(active[dayKey(now)]) };
}

const two = (value: number) => String(value).padStart(2, "0");

/** The time left until the first part of the exam starts, second by second. */
function CountDown() {
  const { day, today } = useExam();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  if (today) return <p className="count-down"><b>Provet är i dag. Lycka till!</b></p>;
  if (!day) return null;
  const seconds = Math.max(0, Math.floor((new Date(`${day}T${STARTS}`).getTime() - now) / 1000));
  const days = Math.floor(seconds / 86_400);
  const parts = [[days, days === 1 ? "dag" : "dagar"], [Math.floor(seconds / 3600) % 24, "tim"], [Math.floor(seconds / 60) % 60, "min"], [seconds % 60, "sek"]] as const;
  return (
    <div className="count-down" role="timer" aria-label={`${days} ${days === 1 ? "dag" : "dagar"} kvar till högskoleprovet`}>
      <p>Kvar till högskoleprovet den {new Date(midnight(day)).toLocaleDateString("sv-SE", { day: "numeric", month: "long" })}</p>
      <ol aria-hidden="true">{parts.map(([value, unit], i) => <li key={unit}><b>{i ? two(value) : value}</b><small>{unit}</small></li>)}</ol>
    </div>
  );
}

/** The time practised since Monday, and the goal for the week. */
function Week({ active }: { active: Days }) {
  const [targets, setTargets] = useStored(TARGETS_KEY, FIRST_TARGETS, isTargets);
  const [seconds] = useStored<Days>(TIME_KEY, {}, isDays);
  const spent = sumOf(practisedTime(seconds, active), weekOf(Date.now()));
  // Rounded down, so that it never says 100 before the goal is reached.
  const percent = Math.floor(spent / (targets.hours * 36));
  return (
    <div className="week-goal">
      <p>Pluggat den här veckan</p>
      <div>
        <b>{duration(spent).map(([value, unit]) => <span key={unit}>{value}<small> {unit} </small></span>)}</b>
        <select aria-label="Mål för veckan" value={targets.hours} onChange={(event) => setTargets({ ...targets, hours: Number(event.target.value) })}>
          {WEEK_HOURS.map((hours) => <option key={hours} value={hours}>Mål {hours} {hours === 1 ? "timme" : "timmar"}</option>)}
        </select>
        <p className="reached"><i aria-hidden="true" style={{ "--done": `${Math.min(100, percent)}%` } as CSSProperties} /><span>{percent} %<span className="sr"> av målet</span></span></p>
      </div>
    </div>
  );
}

/** Lets the visitor set the goals for the day. The words are the same goal as under Ord. */
function OwnGoals() {
  const [deck] = useStored<Deck>(MEMORY_KEY, {}, isDeck);
  const [targets, setTargets] = useStored(TARGETS_KEY, FIRST_TARGETS, isTargets);
  return (
    <div className="own-goals">
      <label>Ord <PaceSelect available={total} deck={deck} /></label>
      <label>Uppgifter <select value={targets.questions} onChange={(event) => setTargets({ ...targets, questions: Number(event.target.value) })}>{QUESTIONS.map((count) => <option key={count}>{count}</option>)}</select></label>
    </div>
  );
}

/** The word falls into its gap when the site is opened, not every time someone comes back to the start page. */
let landed = false;

/** The top of the start page: days in a row, the time left, the word of the day and what to do today. The list has the address #start/i-dag. */
export function Today({ progress, resume }: { progress: Progress; resume: { href: string; text: string } | null }) {
  const { missed, tasks, row, active, longest, fresh, practised } = useAgenda(progress);
  const account = useAccount();
  const [editing, setEditing] = useState(false);
  const [landing] = useState(() => (landed ? undefined : "landing"));
  useEffect(() => { landed = true; }, []);
  const left = tasks.filter(({ done }) => !done).length;
  return (
    <section className="welcome">
      <header>
        {fresh ? (
          <div>
            <h1>Öva till <span className="whole-word">högskole<span className="fits"><i className={landing}>provet</i></span></span></h1>
            {SYNC && !account ? (
              <p>Gratis, med förklaringar till varje svar. Börja direkt, <a href="#konto">skapa konto</a> eller <a href={LOGIN}>logga in</a>.</p>
            ) : <p>Gratis. Ord, MEK och läsförståelse, med förklaringar till varje svar.</p>}
          </div>
        ) : (
          <div>
            <h1 className="in-row"><b className={landing}>{row}</b> {row === 1 ? "dag" : "dagar"} i rad</h1>
            <p>
              {practised ? `Du har övat i dag. Kom tillbaka i morgon, så blir det ${row + 1}.` : row ? `Öva i dag, så blir det ${row + 1}.` : `Börja om i dag.${longest > 1 ? ` Din längsta svit är ${longest} dagar.` : ""}`}
              {resume && <> <a href={resume.href}>{resume.text}</a></>}
            </p>
          </div>
        )}
        <div className="status">
          <Week active={active} />
          <CountDown />
        </div>
      </header>
      <WeekReady />
      <DailyWord />
      <div className="agenda" id="i-dag">
        <div>
          <h2>{left ? "Tre mål för i dag" : "Klart för i dag"}</h2>
          <button type="button" className="plain" aria-expanded={editing} onClick={() => setEditing(!editing)}>{editing ? "Klar" : "Ändra målen"}</button>
        </div>
        {editing && <OwnGoals />}
        <ul>
          {tasks.map(({ name, href, done, text }) => (
            <li key={name}>
              <a href={href} className={done ? "done" : undefined}>
                <i aria-hidden="true">{done && "✓"}</i>
                <span><b>{name}</b>{done && <span className="sr"> Klart.</span>}<small>{text}</small></span>
              </a>
            </li>
          ))}
        </ul>
        {missed && <a className="to-misses" href="#fel">Gör om dina fel</a>}
        {!fresh && <Remind />}
      </div>
    </section>
  );
}

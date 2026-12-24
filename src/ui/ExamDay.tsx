import { useId, useState } from "react";
import { dayKey } from "../core/days.ts";
import { daysLeft, EXAMS, midnight } from "../core/exams.ts";
import { EVERY_WORD, HIGHEST, isLevel, LOWEST, neededFor, STEP, wordsFor } from "../core/goal.ts";
import { countStatuses, daysTo, LAST_LAP, MEMORY_DAY, minutesFor, newPerDay, newToday, paceForAll, replan, type Deck } from "../core/memory.ts";
import { decimal, VERBAL } from "../core/scale.ts";
import type { Card } from "../core/words.ts";
import { Plan } from "./Plan.tsx";
import { isDeck, MEMORY_KEY, useStored } from "./store.ts";

const PACES = [5, 10, 15, 20, 25, 30, 40, 50];
/** More new words a day than this is hard to keep up. */
const MOST_FOR_MANY = 30;
export const EXAM_KEY = "luckan.provdag";

const written = (time: number) => new Date(time).toLocaleDateString("sv-SE", { day: "numeric", month: "long", year: "numeric" });

/** The day the visitor takes the exam: the next one unless they have chosen another. Empty means no exam. */
export function useExam() {
  const [chosen, choose] = useStored<string>(EXAM_KEY, "auto");
  const coming = EXAMS.map(({ day }) => day).filter((day) => midnight(day) > Date.now());
  const day = chosen === "auto" || (chosen && !coming.includes(chosen)) ? (coming[0] ?? "") : chosen;
  return { day, time: day ? midnight(day) : null, coming, choose, /** Whether an exam is written today. */ today: chosen !== "" && EXAMS.some(({ day }) => day === dayKey(Date.now())) };
}

/** What the visitor aims for. Zero means not chosen: no score, or as many words as we suggest. */
interface Goal { level: number; words: number }
export const GOAL_KEY = "luckan.mal";
export const isGoal = (goal: Goal) => typeof goal?.level === "number" && (goal.level === 0 || isLevel(goal.level)) && typeof goal.words === "number" && goal.words >= 0;
const DEFAULT_LEVEL = 1.5;

export function useGoal(available: number) {
  const [goal, setGoal] = useStored<Goal>(GOAL_KEY, { level: 0, words: 0 }, isGoal);
  const suggested = wordsFor(goal.level || DEFAULT_LEVEL, available);
  return { level: goal.level, aim: goal.level || DEFAULT_LEVEL, suggested, target: Math.min(available, goal.words || suggested), setGoal };
}

/**
 * Words a day: the goal on the start page and under Ord, and how many new ones the repetition gives.
 * The visitor may set their own number, otherwise it follows from the goal and the exam day.
 */
export function usePace(available: number, deck: Deck) {
  const { time } = useExam();
  const now = Date.now();
  const [own, setOwn] = useStored<number>("luckan.nya-per-dag", 0, (saved) => saved === 0 || PACES.includes(saved as number));
  const { level, target } = useGoal(available);
  const seen = Object.keys(deck).length;
  // Counted from this morning, so that the number stays the same all day.
  const unseen = Math.max(0, target - seen + newToday(deck, now));
  // Someone who has set a goal gets the pace that reaches it, however high. Others start low.
  const suggested = level ? Math.max(newPerDay(unseen, now, time), paceForAll(unseen, now, time) ?? 0) : PACES[0]!;
  return { pace: own || suggested, own, suggested, setOwn };
}

export function PaceSelect({ available, deck, id }: { available: number; deck: Deck; id?: string }) {
  const { own, suggested, setOwn } = usePace(available, deck);
  return (
    <select id={id} value={own} onChange={(event) => setOwn(Number(event.target.value))}>
      <option value={0}>{suggested} (förslag)</option>
      {PACES.map((pace) => <option key={pace} value={pace}>{pace}</option>)}
    </select>
  );
}

export function PacePicker({ words, deck }: { words: readonly Card[]; deck: Deck }) {
  const { pace } = usePace(words.length, deck);
  const id = useId();
  return (
    <p className="pace">
      <label htmlFor={id}>Nya ord per dag</label>
      <PaceSelect id={id} available={words.length} deck={deck} />
      <small>Ungefär {minutesFor(pace)} minuter om dagen med repetitioner.{pace > MOST_FOR_MANY && " Välj ett lägre tal om det är för mycket."}</small>
    </p>
  );
}

const count = (number: number) => number.toLocaleString("sv-SE");

/** The goal, how far the visitor has come towards it, and what it takes to get there before the exam. */
export function ExamDay({ words }: { words: readonly Card[] }) {
  const [deck, setDeck] = useStored<Deck>(MEMORY_KEY, {}, isDeck);
  const { day, time, coming, choose, today } = useExam();
  const { pace, suggested: enough, setOwn } = usePace(words.length, deck);
  const { level, aim, suggested, target, setGoal } = useGoal(words.length);
  const [editing, setEditing] = useState(false);
  const now = Date.now();
  const statuses = countStatuses(words, deck);
  const known = statuses.known + statuses.learned;
  const share = Math.min(100, (100 * known) / target);
  const left = Math.max(0, target - (words.length - statuses.new));
  const last = now + Math.ceil(left / pace) * MEMORY_DAY;
  /** Whether there is time for the last lap, when every word comes back once more. Without it, seeing every word is what counts. */
  const repeats = time !== null && daysTo(time, now) > LAST_LAP;
  const least = time ? Math.ceil(left / Math.max(1, daysTo(time, now))) : 0;
  const needed = time ? Math.ceil(left / Math.max(1, daysTo(time, now) - LAST_LAP)) : 0;
  /** The visitor has chosen a pace that does not reach the goal. */
  const short = left > 0 && enough > pace && Math.ceil(left / pace) > (time ? daysTo(time, now) - LAST_LAP : Infinity);
  const change = (next: string) => {
    choose(next);
    setDeck((before) => replan(before, now, next ? midnight(next) : null));
  };
  const open = editing || !level;
  const most = Math.ceil(words.length / STEP);
  const aimFor = (goal: Goal) => {
    setGoal(goal);
    // Stays open while the visitor is still trying things out.
    setEditing(true);
  };
  return (
    <div className="exam-day">
      {today ? <p className="days"><span>Provet är i dag. Lycka till!</span></p> : time ? <p className="days"><b>{daysLeft(time, now).days}</b> <span>{daysLeft(time, now).text}</span></p> : <p className="days"><span>Inget prov valt</span></p>}
      <label>
        Provdag
        <select value={day} onChange={(event) => change(event.target.value)}>
          {coming.map((option) => <option key={option} value={option}>{written(midnight(option))}</option>)}
          <option value="">Inget prov</option>
        </select>
      </label>
      {level > 0 && (
        <div className="reach">
          <p><b>{share.toLocaleString("sv-SE", { maximumFractionDigits: share < 10 ? 1 : 0 })} %</b> <span>av ditt mål: du kan {count(known)} av {count(target)} ord</span></p>
          <div className="meter" aria-hidden="true"><i style={{ width: `${share}%` }} /></div>
        </div>
      )}
      {open && (
        <div className="aim">
          <label>
            <span>Vilken normerad poäng siktar du på? <b>{decimal(aim)}</b></span>
            <input type="range" min={LOWEST} max={HIGHEST} step={0.1} value={aim} onChange={(event) => aimFor({ level: Math.round(Number(event.target.value) * 10) / 10, words: 0 })} />
          </label>
          <label>
            <span>Hur många ord vill du lära dig? <b>{target === words.length ? `alla ${count(target)}` : count(target)}</b></span>
            <input type="range" min={1} max={most} value={Math.ceil(target / STEP)} aria-valuetext={`${target} ord`} onChange={(event) => aimFor({ level: aim, words: Number(event.target.value) === most ? EVERY_WORD : Number(event.target.value) * STEP })} />
          </label>
          <p>
            {decimal(aim)} krävde minst {neededFor(aim)} rätt av {VERBAL.questions} på verbala delen {VERBAL.name}.{" "}
            {suggested === words.length ? "Då har du råd med högst några få fel, så vi föreslår alla ord." : `Vi föreslår ${count(suggested)} ord.`}{" "}
            {time && left > 0 && `Med det målet blir det ungefär ${count(needed)} nya ord om dagen fram till provet${level || needed === pace ? "" : `, i stället för ${pace}`}. `}
            Det är vår uppskattning och inget löfte. Orden som har kommit på riktiga prov kommer först.
          </p>
          <button type="button" className="main" onClick={() => { setGoal((before) => ({ ...before, level: aim })); setEditing(false); }}>{level ? "Klar" : "Sätt målet"}</button>
        </div>
      )}
      {level > 0 && !open && (
        <p className="plan">
          {!left
            ? `Du har gått igenom så många ord som du siktade på.${time ? ` Varje ord kommer tillbaka en sista gång under de ${LAST_LAP} dagarna före provet.` : ""}`
            : !time
              ? `Med ${pace} nya ord om dagen har du gått igenom alla den ${written(last)}.`
              : Math.ceil(left / pace) <= daysTo(time, now) - LAST_LAP
                ? `Ta ${pace} nya ord om dagen, så har du gått igenom alla den ${written(last)}. Sedan hinner varje ord komma tillbaka en sista gång före provet.`
                : left <= pace * daysTo(time, now)
                  ? `Med ${pace} nya ord om dagen hinner du precis gå igenom alla ${count(left)} som är kvar, men de sista hinner inte repeteras ordentligt före provet. Ta ${needed} om dagen om du orkar.`
                : daysTo(time, now) <= LAST_LAP
                  ? "Nu är det nära. Ett nytt ord hinner knappt komma tillbaka före provet, så repetera hellre de ord du redan har börjat med."
                : `Med ${pace} nya ord om dagen hinner du gå igenom ${count(Math.min(left, pace * daysTo(time, now)))} av de ${count(left)} som är kvar före provet. För att hinna alla${repeats ? " och repetera dem" : ""} behövs ${count(repeats ? needed : least)} om dagen${(repeats ? needed : least) > PACES.at(-1)! ? ", och det är mer än de flesta orkar" : ""}. Orden från riktiga prov kommer först.`}
          {short && <>{" "}<button type="button" onClick={() => setOwn(0)}>Ta {count(enough)} om dagen</button> eller</>}
          {" "}<button type="button" onClick={() => setEditing(true)}>{short ? "ändra" : "Ändra"} målet {decimal(level)}</button>
        </p>
      )}
    </div>
  );
}

/** The page under Statistik where the globe on the start page gets its size. */
export function GoalPage({ words }: { words: readonly Card[] }) {
  const [deck] = useStored<Deck>(MEMORY_KEY, {}, isDeck);
  const { pace } = usePace(words.length, deck);
  return (
    <section className="page">
      <h1>Ditt mål</h1>
      <p className="lead">Välj vilken poäng du siktar på. Klotet på startsidan får en kula för varje ord i målet.</p>
      <ExamDay words={words} />
      <p className="fine">Vilken poäng behövs? Sök upp din utbildning i <a href="https://www.studera.nu/sa-kommer-du-in/anmalan-och-antagning/antagningsstatistik/" target="_blank" rel="noopener">antagningsstatistiken på studera.nu</a>. Gränsen ändras från år till år.</p>
      <PacePicker words={words} deck={deck} />
      <Plan pace={pace} />
      <div className="go"><a className="quiet" href="#start">Se klotet</a></div>
    </section>
  );
}

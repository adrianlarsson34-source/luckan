import { useId, useState } from "react";
import { LEVELS, shareFor, STEP, wordsFor } from "../core/goal.ts";
import { countStatuses, daysTo, LAST_LAP, MEMORY_DAY, newPerDay, newToday, replan, type Deck } from "../core/memory.ts";
import { decimal } from "../core/scale.ts";
import type { Card } from "../core/words.ts";
import { isDeck, MEMORY_KEY, useStored } from "./store.ts";

/** Set by UHR: https://www.studera.nu/hogskoleprov/anmalan/forbered/ */
const EXAMS = ["2027-04-10", "2027-10-24"];
const PACES = [5, 10, 15, 20, 25, 30, 40, 50];
export const EXAM_KEY = "luckan.provdag";

const midnight = (day: string) => new Date(`${day}T00:00`).getTime();
const written = (time: number) => new Date(time).toLocaleDateString("sv-SE", { day: "numeric", month: "long", year: "numeric" });

/** The day the visitor takes the exam: the next one unless they have chosen another. Empty means no exam. */
export function useExam() {
  const [chosen, choose] = useStored<string>(EXAM_KEY, "auto");
  const coming = EXAMS.filter((day) => midnight(day) > Date.now());
  const day = chosen === "auto" || (chosen && !coming.includes(chosen)) ? (coming[0] ?? "") : chosen;
  return { day, time: day ? midnight(day) : null, coming, choose };
}

/** What the visitor aims for. Zero means not chosen: no score, or as many words as we suggest. */
interface Goal { level: number; words: number }
export const GOAL_KEY = "luckan.mal";
export const isGoal = (goal: Goal) => typeof goal?.level === "number" && (goal.level === 0 || LEVELS.includes(goal.level as (typeof LEVELS)[number])) && typeof goal.words === "number" && goal.words >= 0;
const DEFAULT_LEVEL = 1.5;

function useGoal(available: number) {
  const [goal, setGoal] = useStored<Goal>(GOAL_KEY, { level: 0, words: 0 }, isGoal);
  const suggested = wordsFor(goal.level || DEFAULT_LEVEL, available);
  return { level: goal.level, suggested, target: Math.min(available, goal.words || suggested), setGoal };
}

/** New words a day. The visitor may set their own number, otherwise it follows from the goal and the exam day. */
export function usePace(words: readonly Card[], deck: Deck) {
  const { time } = useExam();
  const now = Date.now();
  const [own, setOwn] = useStored<number>("luckan.nya-per-dag", 0, (saved) => saved === 0 || PACES.includes(saved as number));
  const { target } = useGoal(words.length);
  const seen = Object.keys(deck).length;
  // Counted from this morning, so that the number stays the same all day.
  const suggested = newPerDay(Math.max(0, target - seen + newToday(deck, now)), now, time);
  return { pace: own || suggested, own, suggested, setOwn };
}

export function PacePicker({ words, deck }: { words: readonly Card[]; deck: Deck }) {
  const { own, suggested, setOwn } = usePace(words, deck);
  const id = useId();
  return (
    <p className="pace">
      <label htmlFor={id}>Nya ord per dag</label>
      <select
        id={id}
        value={own}
        onChange={(event) => setOwn(Number(event.target.value))}
      >
        <option value={0}>{suggested} (förslag)</option>
        {PACES.map((pace) => <option key={pace} value={pace}>{pace}</option>)}
      </select>
    </p>
  );
}

const count = (number: number) => number.toLocaleString("sv-SE");

/** The goal, how far the visitor has come towards it, and what it takes to get there before the exam. */
export function ExamDay({ words }: { words: readonly Card[] }) {
  const [deck, setDeck] = useStored<Deck>(MEMORY_KEY, {}, isDeck);
  const { day, time, coming, choose } = useExam();
  const { pace } = usePace(words, deck);
  const { level, suggested, target, setGoal } = useGoal(words.length);
  const [editing, setEditing] = useState(false);
  const now = Date.now();
  const statuses = countStatuses(words, deck);
  const known = statuses.known + statuses.learned;
  const share = Math.min(100, (100 * known) / target);
  const left = Math.max(0, target - (words.length - statuses.new));
  const last = now + Math.ceil(left / pace) * MEMORY_DAY;
  const change = (next: string) => {
    choose(next);
    setDeck((before) => replan(before, now, next ? midnight(next) : null));
  };
  const open = editing || !level;
  return (
    <div className="exam-day">
      {time ? <p className="days"><b>{daysTo(time, now)}</b> <span>dagar till provet</span></p> : <p className="days"><span>Inget prov valt</span></p>}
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
          <h2>Vilken normerad poäng siktar du på?</h2>
          <div className="chips" role="group" aria-label="Normerad poäng">
            {LEVELS.map((option) => (
              <button key={option} type="button" aria-pressed={level === option} onClick={() => { setGoal({ level: option, words: 0 }); setEditing(true); }}>{decimal(option)}</button>
            ))}
          </div>
          {level > 0 && (
            <>
              <p>För {decimal(level)} behöver du ungefär {Math.round(shareFor(level) * 100)} % rätt på verbala delen. Vi föreslår därför {count(suggested)} ord. Det är vår uppskattning, inget löfte.</p>
              <label>
                <span>Mitt mål: <b>{count(target)} ord</b></span>
                <input type="range" min={STEP} max={Math.floor(words.length / STEP) * STEP} step={STEP} value={target} onChange={(event) => setGoal({ level, words: Number(event.target.value) })} />
              </label>
              <button type="button" className="main" onClick={() => setEditing(false)}>Klar</button>
            </>
          )}
        </div>
      )}
      {level > 0 && !open && (
        <p className="plan">
          {!left
            ? `Du har gått igenom så många ord som du siktade på.${time ? ` Varje ord kommer tillbaka en sista gång under de ${LAST_LAP} dagarna före provet.` : ""}`
            : !time
              ? `Med ${pace} nya ord om dagen har du gått igenom alla den ${written(last)}.`
              : last < time - LAST_LAP * MEMORY_DAY
                ? `Ta ${pace} nya ord om dagen, så har du gått igenom alla den ${written(last)}. Sedan hinner varje ord komma tillbaka en sista gång före provet.`
                : `Med ${pace} nya ord om dagen hinner du gå igenom ${count(Math.min(left, pace * daysTo(time, now)))} av de ${count(left)} som är kvar före provet.`}
          {" "}<button type="button" onClick={() => setEditing(true)}>Ändra målet {decimal(level)}</button>
        </p>
      )}
    </div>
  );
}

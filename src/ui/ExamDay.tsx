import { useId } from "react";
import { countStatuses, daysTo, LAST_LAP, MEMORY_DAY, newPerDay, replan, type Deck } from "../core/memory.ts";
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

/** New words a day. The visitor may set their own number, otherwise it follows from the exam day. */
export function usePace(unseen: number) {
  const { time } = useExam();
  const [own, setOwn] = useStored<number>("luckan.nya-per-dag", 0, (saved) => saved === 0 || PACES.includes(saved as number));
  const suggested = newPerDay(unseen, Date.now(), time);
  return { pace: own || suggested, own, suggested, setOwn };
}

export function PacePicker({ unseen, change }: { unseen: number; change(pace: number): void }) {
  const { own, suggested, setOwn } = usePace(unseen);
  const id = useId();
  return (
    <p className="pace">
      <label htmlFor={id}>Nya ord per dag</label>
      <select
        id={id}
        value={own}
        onChange={(event) => {
          const picked = Number(event.target.value);
          setOwn(picked);
          change(picked || suggested);
        }}
      >
        <option value={0}>{suggested} (förslag)</option>
        {PACES.map((pace) => <option key={pace} value={pace}>{pace}</option>)}
      </select>
    </p>
  );
}

/** How long it is until the exam, and whether all words will be seen before it. */
export function ExamDay({ words }: { words: readonly Card[] }) {
  const [deck, setDeck] = useStored<Deck>(MEMORY_KEY, {}, isDeck);
  const count = countStatuses(words, deck);
  const unseen = count.new;
  const known = count.known + count.learned;
  const share = (100 * known) / words.length;
  const { pace } = usePace(unseen);
  const { day, time, coming, choose } = useExam();
  const now = Date.now();
  const last = now + Math.ceil(unseen / pace) * MEMORY_DAY;
  const change = (next: string) => {
    choose(next);
    setDeck((before) => replan(before, now, next ? midnight(next) : null));
  };
  return (
    <div className="exam-day">
      {time ? <p className="days"><b>{daysTo(time, now)}</b> <span>dagar till provet</span></p> : <p className="days"><span>Inget prov valt</span></p>}
      <div className="reach">
        <p><b>{share.toLocaleString("sv-SE", { maximumFractionDigits: share < 10 ? 1 : 0 })} %</b> <span>av orden kan du, {known.toLocaleString("sv-SE")} av {words.length.toLocaleString("sv-SE")}</span></p>
        <div className="meter" aria-hidden="true"><i style={{ width: `${share}%` }} /></div>
      </div>
      <p className="plan">
        {!time
          ? "Orden kommer tillbaka med längre och längre mellanrum, utan slutdatum."
          : !unseen
            ? `Du har sett alla ord. Varje ord kommer tillbaka en sista gång under de ${LAST_LAP} dagarna före provet.`
            : last < time - LAST_LAP * MEMORY_DAY
              ? `Ta ${pace} nya ord om dagen, så har du gått igenom alla den ${written(last)}, i god tid före provet. Varje ord kommer tillbaka en sista gång under de ${LAST_LAP} dagarna före provet.`
              : `Med ${pace} nya ord om dagen hinner du se ${Math.min(unseen, pace * daysTo(time, now))} av de ${unseen} som är kvar.`}
      </p>
      <label>
        Provdag
        <select value={day} onChange={(event) => change(event.target.value)}>
          {coming.map((option) => <option key={option} value={option}>{written(midnight(option))}</option>)}
          <option value="">Inget prov</option>
        </select>
      </label>
    </div>
  );
}

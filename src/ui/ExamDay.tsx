import { daysTo, LAST_LAP, MEMORY_DAY, newPerDay, replan, type Deck } from "../core/memory.ts";
import { isDeck, MEMORY_KEY, useStored } from "./store.ts";

/** Set by UHR: https://www.studera.nu/hogskoleprov/anmalan/forbered/ */
const EXAMS = ["2027-04-10", "2027-10-24"];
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

/** How long it is until the exam, and whether all words will be seen before it. */
export function ExamDay({ unseen }: { unseen: number }) {
  const { day, time, coming, choose } = useExam();
  const [, setDeck] = useStored<Deck>(MEMORY_KEY, {}, isDeck);
  const now = Date.now();
  const pace = newPerDay(unseen, now, time);
  const last = now + Math.ceil(unseen / pace) * MEMORY_DAY;
  const change = (next: string) => {
    choose(next);
    setDeck((before) => replan(before, now, next ? midnight(next) : null));
  };
  return (
    <div className="exam-day">
      {time ? <p className="days"><b>{daysTo(time, now)}</b> <span>dagar till provet</span></p> : <p className="days"><span>Inget prov valt</span></p>}
      <p>
        {!time
          ? "Orden kommer tillbaka med längre och längre mellanrum, utan slutdatum."
          : !unseen
            ? `Du har sett alla ord. Varje ord kommer tillbaka en sista gång under de ${LAST_LAP} dagarna före provet.`
            : last < time - LAST_LAP * MEMORY_DAY
              ? `Med ${pace} nya ord om dagen har du sett alla den ${written(last)}. Varje ord kommer tillbaka en sista gång under de ${LAST_LAP} dagarna före provet.`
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

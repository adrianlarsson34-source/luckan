import { useState } from "react";
import { dayKey, daysInRow, withTraces, type Days } from "../core/days.ts";
import { daysTo, dueWords, type Deck } from "../core/memory.ts";
import { LAP } from "../core/queue.ts";
import { calendarFile, googleLink, nextAt } from "../core/reminder.ts";
import type { WordResults } from "../core/words.ts";
import { dailyDone } from "./Daily.tsx";
import { useExam } from "./ExamDay.tsx";
import { firstReadingTries, READING_RESULTS_KEY } from "./run.ts";
import { ADDRESS } from "./share.ts";
import { DAYS_KEY, ENOUGH, firstTries, firstWordTries, isDays, isDeck, isWordResults, MEMORY_KEY, TIME_KEY, useStored, WORD_RESULTS_KEY, type Progress } from "./store.ts";

/** Minutes a day. Low enough to be done on a bad day too, since practising at all matters most. */
const MINUTES = 10;
const HOURS = Array.from({ length: 16 }, (_, i) => `${String(i + 7).padStart(2, "0")}:00`);

/** Puts a daily reminder in the visitor's own calendar, so that nothing has to be sent from here. */
function Remind() {
  const { day } = useExam();
  const [clock, setClock] = useState("19:00");
  const [told, setTold] = useState(false);
  const reminder = () => ({ from: nextAt(clock, Date.now()), until: day, address: ADDRESS });
  const save = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([calendarFile(reminder(), Date.now())], { type: "text/calendar" }));
    link.download = "luckan.ics";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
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

/** Three small things to do today, for someone who has practised before. Null for a new visitor. */
export function useAgenda(progress: Progress) {
  const [answers] = useStored<Days>(DAYS_KEY, {}, isDays);
  const [time] = useStored<Days>(TIME_KEY, {}, isDays);
  const [deck] = useStored<Deck>(MEMORY_KEY, {}, isDeck);
  const [results] = useStored<WordResults>(WORD_RESULTS_KEY, {}, isWordResults);
  const [reading] = useStored<WordResults>(READING_RESULTS_KEY, {}, isWordResults);
  const now = Date.now();
  const cards = Object.values(deck);
  if (!cards.length && !Object.keys(answers).length) return null;
  const morning = new Date(now).setHours(0, 0, 0, 0);
  const asked = cards.filter(({ last_review }) => last_review >= morning).length;
  const due = dueWords(deck, now).length;
  const minutes = Math.floor((time[dayKey(now)] ?? 0) / 60);
  const row = daysInRow(withTraces(answers, cards.map(({ last_review }) => last_review)), now);
  const parts = [
    { name: "ord", href: "#ordtest", tries: firstWordTries(results) },
    { name: "svensk läsning", href: "#las", tries: firstReadingTries(reading, "las") },
    { name: "MEK", href: "#trana", tries: firstTries(progress) },
    { name: "engelsk läsning", href: "#elf", tries: firstReadingTries(reading, "elf") },
  ];
  const [weakest, other] = parts.filter(({ tries }) => tries.total >= ENOUGH).toSorted((a, b) => a.tries.right / a.tries.total - b.tries.right / b.tries.total);
  const tasks = [
    { name: `Repetera ${LAP} ord`, href: "#ordkort", done: asked >= LAP, text: asked >= LAP ? `${asked} ord i dag${due ? `, ${due} väntar` : ""}` : due ? `${due} ord väntar på dig` : `${asked} av ${LAP} klara` },
    { name: "Lös dagens lucka", href: "#dagens", done: dailyDone(), text: dailyDone() ? "En ny kommer vid midnatt" : "En uppgift, samma för alla" },
    { name: `Öva i ${MINUTES} minuter`, href: weakest && other ? weakest.href : "#mek", done: minutes >= MINUTES, text: minutes >= MINUTES ? `${minutes} minuter i dag` : `${minutes} av ${MINUTES}. ${weakest && other ? `Mest att vinna på ${weakest.name}` : "Välj vad du vill öva på"}` },
  ];
  return { tasks, row, left: tasks.filter(({ done }) => !done).length };
}

/** The part of the start page that says what to do today. Its address is #start/i-dag. */
export function Agenda({ tasks, row, left }: NonNullable<ReturnType<typeof useAgenda>>) {
  const { time: exam } = useExam();
  const now = Date.now();
  return (
    <section className="agenda" id="i-dag" aria-labelledby="agenda">
      <header>
        <h2 id="agenda">{left ? "I dag" : "Klart för i dag"}</h2>
        <p>{[row > 1 && `${row} dagar i rad`, exam && `${daysTo(exam, now)} dagar till provet`].filter(Boolean).join(" · ")}</p>
      </header>
      <ul>
        {tasks.map(({ name, href, done, text }) => (
          <li key={href}>
            <a href={href} className={done ? "done" : undefined}>
              <i aria-hidden="true">{done && "✓"}</i>
              <span><b>{name}</b>{done && <span className="sr"> Klart.</span>}<small>{text}</small></span>
            </a>
          </li>
        ))}
      </ul>
      <Remind />
    </section>
  );
}

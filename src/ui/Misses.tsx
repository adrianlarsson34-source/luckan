import { useMemo, useState } from "react";
import { pickMissed } from "../core/misses.ts";
import { ALL_PARTS, mekTask, readingTasks, wordTask, type ReadingText, type Task } from "../core/reading.ts";
import type { MekItem } from "../core/types.ts";
import type { Word, WordResults } from "../core/words.ts";
import rawTexts from "../data/reading.json";
import { plain } from "../core/math.ts";
import { Choose } from "./Choose.tsx";
import { toTop } from "./motion.ts";
import { Player, useAnswer } from "./Player.tsx";
import { QUANT_TASKS } from "./quantTasks.ts";
import { Doors } from "./Menu.tsx";
import { isSavedRun, MISSED_KEY, newRun, QUANT_RESULTS_KEY, READING_RESULTS_KEY, type Run } from "./run.ts";
import { Choice, COUNT } from "./Setup.tsx";
import { isWordResults, useStored, WORD_RESULTS_KEY, type Progress } from "./store.ts";

const READING_TASKS = (rawTexts as ReadingText[]).flatMap(readingTasks);
const COUNTS = [5, 10, 20, 30];
const ALL = "alla";
/** Rows shown for each part before the visitor asks for the rest. */
const ROWS = 20;

/** What a question is called in the list. */
function nameOf({ word, mek, reading, quant }: Task): { head: string; text?: string } {
  if (word) return { head: word.word };
  if (mek) return { head: mek.text.replace(/_{2,}/g, "…") };
  if (quant) {
    const { text, ask, one, two } = quant.item;
    return { head: plain([text, ask ?? `${one} eller ${two}?`].filter(Boolean).join(" ")), ...(quant.source && { text: quant.source.title }) };
  }
  const { text, number } = reading!;
  return { head: text.questions[number - 1]!.question || `Lucka ${number}`, text: text.title };
}

/** Every question that was wrong the last time, from all parts, and rounds made of them. */
export default function Misses({ words, items, answers, playing }: { words: Word[]; items: MekItem[]; answers: Progress["answers"]; /** Whether a round is open, and not the list. */ playing: boolean }) {
  const [wordResults] = useStored<WordResults>(WORD_RESULTS_KEY, {}, isWordResults);
  const [reading] = useStored<WordResults>(READING_RESULTS_KEY, {}, isWordResults);
  const [quant] = useStored<WordResults>(QUANT_RESULTS_KEY, {}, isWordResults);
  const answer = useAnswer();
  const byId = useMemo(() => new Map([...words.map(wordTask), ...items.map(mekTask), ...READING_TASKS, ...QUANT_TASKS].map((task) => [task.id, task])), [words, items]);
  /** The questions may have changed since the round was saved. */
  const usable = (run: Run | null) => isSavedRun(run) && (run?.ids.every((id, i) => byId.get(id)?.options.length === run.orders[i]!.length) ?? true);
  const [run, setRun] = useStored<Run | null>(MISSED_KEY, null, usable);
  const missed = useMemo(() => [...byId.values()].filter(({ id, word, mek, quant: math }) =>
    (word ? wordResults[word.word] : mek ? answers[mek.id] : math ? quant[id] : reading[id])?.last === false), [byId, wordResults, answers, reading, quant]);
  const [part, setPart] = useState<Task["part"] | typeof ALL>(ALL);
  const [count, setCount] = useState(COUNT);

  const start = (tasks: Task[]) => {
    setRun(newRun("fel", tasks));
    if (!playing) location.hash = "felomgang";
    toTop();
  };
  const back = () => void (location.hash = "fel");

  if (playing && run?.ids.length) {
    const tasks = run.ids.map((id) => byId.get(id)!);
    return (
      <section className="page at-work">
        <h1>Dina fel</h1>
        <Player
          key={run.startedAt} run={run} tasks={tasks} exam={false} set={setRun} answer={answer} finish={() => {}} leave={back}
          home="fel" names={missed.length ? { onward: "Ta fler fel", list: "Till dina fel", leave: "Till dina fel" } : { onward: "Öva mer", list: "", leave: "Till dina fel" }}
          onward={() => (missed.length ? start(pickMissed(missed, COUNT)) : void (location.hash = "verbal"))}
          note={missed.length ? `Du har ${missed.length} fel kvar att göra om.` : "Nu har du inga fel kvar."}
        />
      </section>
    );
  }

  const parts = ALL_PARTS.map(({ id, name }) => ({ id, name, tasks: missed.filter((task) => task.part === id) })).filter(({ tasks }) => tasks.length);
  // The last question of a part may just have been answered right.
  const chosen = parts.some(({ id }) => id === part) ? part : ALL;
  const fitting = chosen === ALL ? missed : missed.filter((task) => task.part === chosen);
  const size = Math.min(count, fitting.length);
  const answered = run?.picks.filter((pick) => pick !== null).length ?? 0;
  return (
    <section className="page stats">
      <h1>Dina fel</h1>
      {missed.length ? (
        <>
          <p className="lead">Här är alla uppgifter som blev fel senaste gången, från alla delar. Svarar du rätt på en uppgift försvinner den härifrån.</p>
          {run && answered > 0 && answered < run.ids.length && <div className="go"><a className="main sun" href="#felomgang">Fortsätt din omgång, {answered} av {run.ids.length} klara</a></div>}
          <div className="setup">
            {parts.length > 1 && (
              <Choice name="Delar">
                <Choose label="Delar" options={[{ id: ALL, name: `Alla ${missed.length}` }, ...parts.map(({ id, name, tasks }) => ({ id, name: `${name} ${tasks.length}` }))]} chosen={chosen} onChoose={setPart} />
              </Choice>
            )}
            {fitting.length > COUNTS[0]! && <Choice name="Antal uppgifter"><Choose label="Antal uppgifter" options={COUNTS.map((id) => ({ id, name: String(id) }))} chosen={count} onChoose={setCount} /></Choice>}
            <div className="begin">
              <button type="button" className="main" onClick={() => start(pickMissed(fitting, count))}>Börja</button>
              <p role="status">{size === 1 ? "1 uppgift" : `${size} uppgifter`}. Du får svaret direkt efter varje uppgift.</p>
            </div>
          </div>
          {parts.filter(({ id }) => chosen === ALL || id === chosen).map((one) => <Listed key={one.id} {...one} start={start} />)}
        </>
      ) : (
        <>
          <p className="lead">Här samlas uppgifter som du svarar fel på, från alla delar. Just nu finns det inga.</p>
          <Doors />
        </>
      )}
    </section>
  );
}

/** The missed questions in one part. Any of them can be done on its own. */
function Listed({ name, tasks, start }: { name: string; tasks: Task[]; start(tasks: Task[]): void }) {
  const [all, setAll] = useState(false);
  return (
    <details className="paper misses">
      <summary>{name} <span>{tasks.length} fel</span></summary>
      <ul>
        {(all ? tasks : tasks.slice(0, ROWS)).map((task) => {
          const { head, text } = nameOf(task);
          return <li key={task.id}><button type="button" lang={task.part === "elf" ? "en" : undefined} onClick={() => start([task])}><b>{head}</b>{text && <small>{text}</small>}</button></li>;
        })}
      </ul>
      {!all && tasks.length > ROWS && <button type="button" className="quiet" onClick={() => setAll(true)}>Visa alla {tasks.length}</button>}
    </details>
  );
}

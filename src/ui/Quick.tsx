import { useMemo, useState } from "react";
import { shuffle } from "../core/random.ts";
import { mekTask, wordTask, type Task } from "../core/reading.ts";
import type { MekItem } from "../core/types.ts";
import type { Word, WordResults } from "../core/words.ts";
import { toTop } from "./motion.ts";
import { Player, useAnswer } from "./Reading.tsx";
import { newRun, type Run } from "./run.ts";
import { load, WORD_RESULTS_KEY, type Progress } from "./store.ts";

/** About five minutes with the time the exam gives, and a moment to read the explanations. */
const WORDS = 6;
const GAPS = 3;
/** So many of them are ones that went wrong before, if there are any. */
const AGAIN = 3;

/** A short mix of words and MEK: some that went wrong, the rest new. */
function pickQuick(words: readonly Word[], items: readonly MekItem[], answers: Progress["answers"]): Task[] {
  const results = load<WordResults>(WORD_RESULTS_KEY, {});
  const choose = (tasks: Task[], last: (task: Task) => boolean | undefined, count: number, again: number) => {
    const mixed = shuffle(tasks);
    const missed = mixed.filter((task) => last(task) === false).slice(0, again);
    const fresh = mixed.filter((task) => last(task) === undefined);
    return [...missed, ...fresh, ...mixed.filter((task) => last(task) === true)].slice(0, count);
  };
  return [
    ...choose(words.filter(({ exam }) => exam).map(wordTask), ({ word }) => results[word!.word]?.last, WORDS, AGAIN - 1),
    ...choose(items.map(mekTask), ({ mek }) => answers[mek!.id]?.last, GAPS, 1),
  ];
}

/** One click, five minutes. The answers are saved like all others, but not the round itself. */
export default function Quick({ words, items, answers }: { words: Word[]; items: MekItem[]; answers: Progress["answers"] }) {
  const answer = useAnswer();
  const make = () => {
    const tasks = pickQuick(words, items, answers);
    return { tasks, run: newRun("fem", tasks) };
  };
  const [{ tasks, run }, setRound] = useState(make);
  const set = useMemo(() => (next: Run) => setRound((before) => ({ ...before, run: next })), []);
  return (
    <section className="page at-work">
      <h1>Öva 5 minuter</h1>
      <Player
        key={run.startedAt} run={run} tasks={tasks} exam={false} set={set} answer={answer} finish={() => {}} home="verbal"
        leave={() => void (location.hash = "verbal")}
        names={{ onward: "Ta fem minuter till", list: "Till verbala delen", leave: "Avsluta" }}
        onward={() => { setRound(make()); toTop(); }}
      />
    </section>
  );
}

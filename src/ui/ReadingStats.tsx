import { readingTasks, type ReadingText, type Task } from "../core/reading.ts";
import type { WordResults } from "../core/words.ts";
import rawTexts from "../data/reading.json";
import { Bars } from "./Bars.tsx";

const TEXTS = rawTexts as ReadingText[];
const KINDS = {
  las: [["Korta texter", "short"], ["Långa texter", "long"]],
  elf: [["Lucktexter", "cloze"], ["Korta texter", "short"], ["Långa texter", "long"]],
} as const;

/** How the questions to the texts have gone, by kind of text and by difficulty, and how many texts are left. */
export default function ReadingStats({ part, results }: { part: "las" | "elf"; results: WordResults }) {
  const texts = TEXTS.filter((text) => text.part === (part === "las" ? "LÄS" : "ELF"));
  const tasks = texts.flatMap(readingTasks);
  const row = (name: string, fits: (task: Task) => boolean) => {
    const seen = tasks.filter((task) => results[task.id] && fits(task));
    return { name, right: seen.filter(({ id }) => results[id]!.first).length, total: seen.length };
  };
  const read = texts.filter((text) => readingTasks(text).some(({ id }) => results[id])).length;
  return (
    <div className="split">
      <div className="paper">
        <h2>{part === "las" ? "Svenska texter" : "Engelska texter"}: andel rätt</h2>
        <h3>Efter sorts text</h3>
        <Bars rows={KINDS[part].map(([name, kind]) => row(name, ({ reading }) => reading!.text.kind === kind))} />
        <h3>Efter svårighet</h3>
        <Bars rows={["Lätt", "Medel", "Svår"].map((name, i) => row(name, ({ reading }) => reading!.text.questions[reading!.number - 1]!.level === i + 1))} />
      </div>
      <div className="paper">
        <h2>{read === texts.length ? "Du har läst alla texter" : `${texts.length - read} texter kvar att läsa`}</h2>
        <p>Du har svarat på frågor till {read} av {texts.length}.</p>
        <a className="main" href={`#${part}`}>Välj en text</a>
      </div>
    </div>
  );
}

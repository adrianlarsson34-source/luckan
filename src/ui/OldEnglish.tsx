import { seeded } from "../core/random.ts";
import { readingTasks, taskOrders, type ReadingText } from "../core/reading.ts";
import rawTexts from "../data/reading.json";
import { play } from "./sound.ts";

const LETTERS = "ABCD";
/** The last number in a booklet without the English part. */
const BEFORE = 30;

const ENGLISH = (rawTexts as ReadingText[]).filter(({ part, id }) => part === "ELF" && !id.startsWith("ex"));
const setOf = ({ id }: ReadingText) => id.slice(0, -1);
/** How many parts are shared out. It must stay the same, or saved answers would meet another text. */
const USED = 10;
/** Our own English parts of ten questions. Texts for the same part share the first part of the id, and those that start with ex are extra practice. */
const SETS = [...new Set(ENGLISH.map(setOf))].slice(0, USED)
  .map((set) => ENGLISH.filter((text) => setOf(text) === set))
  .map((texts, at) => {
    const tasks = texts.flatMap(readingTasks);
    // The order must be the same every time, since only the letters are saved.
    const orders = taskOrders(tasks, seeded(at + 31));
    return { texts, orders, key: tasks.map(({ answer }, i) => LETTERS[orders[i]!.indexOf(answer)]).join("") };
  });
const setFor = (nth: number) => SETS[nth % SETS.length]!;
/** The right letters for questions 31 to 40 in a verbal part. */
export const englishKey = (nth: number) => setFor(nth).key;

/** Questions 31 to 40, which the real booklet lacks. After marking it shows why each answer is right. */
export function OldEnglish({ nth, picks, pick }: { nth: number; picks: string; /** Left out when the test is marked. */ pick?(i: number, letter: string): void }) {
  const { texts, orders, key } = setFor(nth);
  let next = 0;
  return (
    <section className="old-english" id="engelska-delen">
      <h2 className="ready">ELF, uppgift 31 till 40</h2>
      <p>De här engelska uppgifterna är våra egna. De riktiga får bara visas en vecka efter provet.</p>
      {texts.map((text) => {
        const first = next;
        next += text.questions.length;
        return (
          <article key={text.id}>
            <div className="text" lang="en">
              <h3>{text.title}</h3>
              {text.text.split("\n\n").map((paragraph) => (
                <p key={paragraph}>{paragraph.split(/\[(\d)\]/).map((piece, i) => (i % 2 ? <span key={i} className="hole"><small>{BEFORE + first + Number(piece)}</small></span> : piece))}</p>
              ))}
            </div>
            <ol>
              {text.questions.map((question, n) => {
                const at = first + n;
                const i = BEFORE + at;
                return (
                  <li key={i}>
                    <h4><b>{i + 1}</b> {question.question ? <span lang="en">{question.question}</span> : "Vad passar i luckan?"}</h4>
                    <div className="options one" role="group" aria-label={`Uppgift ${i + 1}`}>
                      {orders[at]!.map((option, slot) => {
                        const letter = LETTERS[slot]!;
                        const chosen = picks[i] === letter;
                        const state = pick ? (chosen ? " chosen" : "") : letter === key[at] ? " right" : chosen ? " wrong" : " out";
                        return (
                          <button key={letter} type="button" className={`option${state}`} disabled={!pick} aria-pressed={chosen} onClick={() => { play("bead", 0.6); pick!(i, chosen ? "-" : letter); }}>
                            <b>{letter}</b><span lang="en">{question.options[option]}</span>
                          </button>
                        );
                      })}
                    </div>
                    {!pick && <p className="why">{question.why}</p>}
                  </li>
                );
              })}
            </ol>
          </article>
        );
      })}
    </section>
  );
}

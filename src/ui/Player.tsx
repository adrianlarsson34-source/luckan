import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { Rating, review, type Deck } from "../core/memory.ts";
import { Finale } from "./Finale.tsx";
import { SourcePage } from "./Figure.tsx";
import { Leave } from "./Leave.tsx";
import { countAnswers } from "./days.ts";
import { aroundGap, ALL_PARTS, partOf, sheetOf, type Task } from "../core/reading.ts";
import { withResult, WORD_LETTERS, type WordResults } from "../core/words.ts";
import { Confirm } from "./Confirm.tsx";
import { Example } from "./Example.tsx";
import { Maths } from "./Math.tsx";
import { Offer } from "./Offer.tsx";
import { bringUp, glideTo, isOnward, slotOf, useKeys } from "./motion.ts";
import { MARKS, Question } from "./Question.tsx";
import { Given, Solution } from "./QuantTask.tsx";
import { RemarkHere } from "./Remark.tsx";
import { passLimit, QUANT_RESULTS_KEY, READING_RESULTS_KEY, sum, type Run } from "./run.ts";
import { play } from "./sound.ts";
import { isDeck, isWordResults, MEMORY_KEY, recordAnswer, useStored, WORD_RESULTS_KEY, useProgress } from "./store.ts";
import { Also, Synonyms } from "./Synonyms.tsx";
import { Countdown, Stopwatch } from "./Timer.tsx";
import { repeatWordsFrom } from "./words.tsx";

/** A gap, together with a comma or full stop that must not end up alone on the next line. */
const GAPS = /(\[\d\][.,;:!?)”’]*)/;

const LEVEL_NAMES = ["Lätt", "Medel", "Svår"];
export const levelOf = ({ reading, quant }: Task) => quant?.item.level ?? reading!.text.questions[reading!.number - 1]!.level;

/** The time the exam gives for as many questions of the same kind. */
export const minutesFor = (tasks: Task[]) => Math.max(1, Math.round(sum(tasks.map((task) => partOf(task).minutes / partOf(task).count))));

/** The text, with the deciding place marked once the question is answered. */
function Text({ task, tasks, picks, revealed, known, title }: { task: Task; tasks: Task[]; picks: Run["picks"]; revealed: boolean; /** Whether the answer to a question has been shown. */ known(at: number): boolean; title: boolean }) {
  const { text, number } = task.reading!;
  const quote = revealed ? text.questions[number - 1]!.quote : "";
  /** Gaps show their number, or the chosen word. Once the answer has been shown they hold the right word, so that the text can be read. */
  const fill = (part: string) =>
    part.split(GAPS).map((piece, i) => {
      if (!GAPS.test(piece)) return <Fragment key={i}>{piece}</Fragment>;
      const gap = Number(piece[1]);
      const at = tasks.findIndex(({ id }) => id === `${text.id}-${gap}`);
      const other = tasks[at];
      const pick = picks[at] ?? null;
      const here = gap === number;
      const told = other && known(at);
      const shown = !other ? null : told ? other.options[other.answer] : pick === null ? null : other.options[pick];
      return <span key={i} className="nowrap"><span className={`hole${here ? " here" : ""}${here && revealed ? " right" : ""}${told && pick !== other.answer ? " missed" : ""}`}><small>{gap}</small>{shown ?? <>{"\u200b"}<span className="sr">lucka</span></>}</span>{piece.slice(3)}</span>;
    });
  return (
    <div className="text" lang={text.part === "ELF" ? "en" : undefined}>
      {title && <h3>{text.title}</h3>}
      {text.text.split("\n\n").map((paragraph) => {
        const at = quote ? paragraph.indexOf(quote) : -1;
        return (
          <p key={paragraph}>
            {at < 0 ? fill(paragraph) : <>{fill(paragraph.slice(0, at))}<mark>{fill(quote)}</mark>{fill(paragraph.slice(at + quote.length))}</>}
          </p>
        );
      })}
    </div>
  );
}

/** On a phone the options are far from the gap, so the sentence is shown again above them. */
function Near({ text, gap, word, right }: { text: string; gap: number; word: string | undefined; right: boolean }) {
  const [before, after] = aroundGap(text, gap).map((part) => part.replace(/\[\d\]/g, "…"));
  return (
    <p className="near" lang="en" aria-hidden="true">
      {before}<span className="nowrap"><span className={`hole here${right ? " right" : ""}`}>{word ?? "\u200b"}</span>{MARKS.exec(after!)?.[0]}</span>{after!.replace(MARKS, "")}
    </p>
  );
}

function Options({ task, order, chosen, revealed, pick }: { task: Task; order: number[]; chosen: number | null; revealed: boolean; pick(option: number): void }) {
  const question = task.reading && task.reading.text.questions[task.reading.number - 1]!;
  const note = (option: number) => (question ? (option === task.answer ? question.why : question.wrong[option]) : task.quant?.item.wrong?.[option]);
  return (
    <ol className={task.part === "ord" ? "options five" : "options one"}>
      {order.map((option, slot) => {
        const right = option === task.answer;
        const state = !revealed ? (option === chosen ? " chosen" : "") : right ? " right" : option === chosen ? " wrong" : " out";
        return (
          <li key={option}>
            <button type="button" className={`option${state}`} disabled={revealed} aria-pressed={option === chosen} onClick={() => pick(option)}>
              <b>{WORD_LETTERS[slot]}</b><span lang={task.part === "elf" ? "en" : undefined}>{task.quant ? <Maths>{task.options[option]!}</Maths> : task.options[option]}</span>
            </button>
            {revealed && note(option) && <p className="why"><Maths>{note(option)!}</Maths></p>}
          </li>
        );
      })}
    </ol>
  );
}

function Body({ task, tasks, run, revealed, known, title, pick }: { task: Task; tasks: Task[]; run: Run; revealed: boolean; known(at: number): boolean; /** Whether the text needs its own heading. */ title: boolean; pick(option: number): void }) {
  const order = run.orders[run.current]!;
  const chosen = run.picks[run.current]!;
  if (task.mek) return <Question item={task.mek} order={order} chosen={chosen} revealed={revealed} pick={pick} />;
  const status = <p className="sr" role="status">{revealed && (chosen === null ? "Obesvarad." : chosen === task.answer ? "Rätt svar." : "Fel svar.")}</p>;
  if (task.word) {
    const { word, exam, example, also, synonyms } = task.word;
    return (
      <>
        <p className={word.length > 14 ? "asked long" : "asked"}>{word}</p>
        <Options task={task} order={order} chosen={chosen} revealed={revealed} pick={pick} />
        {revealed && <p className="verdict"><Also of={also} /><Synonyms of={synonyms} />{exam && <span className="from">Kom på provet {exam}</span>}{example && <Example text={example} />}</p>}
        {status}
      </>
    );
  }
  if (task.quant) {
    const { item, source } = task.quant;
    const options = <Options task={task} order={order} chosen={chosen} revealed={revealed} pick={pick} />;
    if (!source) return <><div className="reckon"><Given item={item} />{options}{revealed && <Solution item={item} answer={task.answer} />}</div>{status}</>;
    return (
      <div className="read">
        <SourcePage source={source} />
        <div className="ask">
          <h3><Maths>{item.ask!}</Maths></h3>
          {options}
          {revealed && <Solution item={item} answer={task.answer} />}
          <button type="button" className="plain" onClick={() => glideTo(document.querySelector(".read .source-page"))}>Till början av uppslaget</button>
          {status}
        </div>
      </div>
    );
  }
  const { text, number } = task.reading!;
  const { question } = text.questions[number - 1]!;
  const show = (selector: string) => glideTo(document.querySelector(`.read ${selector}`), selector === "mark" ? "center" : "start");
  return (
    <div className="read">
      <Text task={task} tasks={tasks} picks={run.picks} revealed={revealed} known={known} title={title} />
      <div className="ask">
        <h3 lang={question && text.part === "ELF" ? "en" : undefined}>{question || `Vad passar i lucka ${number}?`}</h3>
        {!question && <Near text={text.text} gap={number} word={revealed ? task.options[task.answer] : chosen === null ? undefined : task.options[chosen]} right={revealed} />}
        <Options task={task} order={order} chosen={chosen} revealed={revealed} pick={pick} />
        <button type="button" className="plain" onClick={() => show(revealed ? "mark" : ".text")}>{revealed ? "Visa stället i texten" : "Till början av texten"}</button>
        {status}
      </div>
    </div>
  );
}

/** The questions one at a time. A whole test shows the answers when it is handed in, a text shows them at once. */
export function Player({ run, tasks, exam, set, answer, finish, leave, onward, note, result, home, names = { onward: "Läs nästa text", list: "Till alla texter", leave: "Välj en annan text" } }: {
  run: Run;
  tasks: Task[];
  exam: boolean;
  set(run: Run): void;
  answer(task: Task, option: number): void;
  finish(): void;
  leave(): void;
  /** Opens the next text, if there is one left to read. */
  onward?: (() => void) | undefined;
  /** What to say under the number of right answers. */
  note?: ReactNode;
  /** The result of a whole test, or what else belongs to the result of a text. */
  result?: ReactNode;
  /** The page to go back to, when it is not the one for the part. */
  home?: string;
  /** What the buttons say that lead away from the questions. */
  names?: Record<"onward" | "list" | "leave", string>;
}) {
  const i = run.current;
  const task = tasks[i]!;
  const done = run.finishedAt !== undefined;
  const revealed = exam ? done : run.picks[i] !== null;
  const open = run.picks.filter((pick) => pick === null).length;
  const page = useRef<HTMLElement>(null);
  const shown = useRef(task);
  const handed = useRef(done);
  const go = (next: number) => set({ ...run, current: next });
  /** After a whole test the visitor can go through only the questions that went wrong. */
  const [onlyWrong, setOnlyWrong] = useState(false);
  const misses = done ? tasks.flatMap((_, at) => (run.picks[at] === tasks[at]!.answer ? [] : [at])) : [];
  const after = onlyWrong ? misses.find((at) => at > i) : i + 1 < tasks.length ? i + 1 : undefined;
  const back = onlyWrong ? misses.findLast((at) => at < i) : i > 0 ? i - 1 : undefined;
  /** On a phone the question is below the text, so the button leads there first. */
  const [below, setBelow] = useState(false);
  useEffect(() => {
    setBelow(false);
    const ask = page.current?.querySelector(".ask");
    if (!ask || revealed) return;
    const watch = new IntersectionObserver(([seen]) => setBelow(!seen!.isIntersecting && seen!.boundingClientRect.top > 0), { rootMargin: "0px 0px -180px" });
    watch.observe(ask);
    return () => watch.disconnect();
  }, [task, revealed]);
  const toQuestion = () => glideTo(page.current!.querySelector(".ask"));
  const outcome = useRef<HTMLDivElement>(null);
  const showOutcome = () => glideTo(outcome.current);
  const parts = ALL_PARTS.filter(({ id }) => tasks.some(({ part }) => part === id));
  const right = (at: number) => run.picks[at] === tasks[at]!.answer;

  const pick = (option: number) => {
    if (revealed) return;
    play(exam ? "flip" : option === task.answer ? "right" : "wrong");
    set({ ...run, picks: run.picks.with(i, option) });
    if (exam) return;
    answer(task, option);
    // On a phone the solution ends up below what is seen, so the page moves just enough to show it.
    if (task.quant) requestAnimationFrame(() => glideTo(document.querySelector(".solution"), "nearest"));
  };

  useEffect(() => {
    const before = shown.current;
    shown.current = task;
    // A test that was just handed in shows the result first.
    if (before === task || handed.current !== done) return void (handed.current = done);
    const element = page.current!;
    element.focus({ preventScroll: true });
    // The next question to the same text or diagram starts at the question, so that the visitor need not pass the text again.
    const same = sheetOf(before) && sheetOf(before) === sheetOf(task);
    bringUp(same ? element.querySelector(".ask")! : element);
  }, [task, done]);

  useKeys((event) => {
    if ((event.target as HTMLElement).closest("input, select")) return;
    const option = run.orders[i]![slotOf(event)];
    if (option !== undefined) pick(option);
    else if (isOnward(event) && run.picks[i] !== null && after !== undefined) {
      event.preventDefault();
      go(after);
    }
    else if (event.key === "ArrowRight" && after !== undefined) go(after);
    else if (event.key === "ArrowLeft" && back !== undefined) go(back);
  });

  const handIn = { needed: open > 0, question: `${open} ${open === 1 ? "uppgift" : "uppgifter"} saknar svar.`, sure: "Lämna in ändå", onConfirm: finish };
  const part = partOf(task);
  return (
    <div className="desk solo pass">
      {!exam ? <Leave to={`#${home ?? tasks[0]!.part}`} /> : !done && <Leave><Confirm className="leave" label="Avsluta" sure="Avsluta utan resultat?" onConfirm={leave} /></Leave>}
      {exam && done && result}
      {exam && done && misses.length > 0 && misses.length < tasks.length && (
        <div className="chips" role="group" aria-label="Gå igenom">
          <button type="button" aria-pressed={!onlyWrong} onClick={() => setOnlyWrong(false)}>Alla uppgifter</button>
          <button type="button" aria-pressed={onlyWrong} onClick={() => { setOnlyWrong(true); go(misses[0]!); }}>{misses.some((at) => run.picks[at] === null) ? `Bara fel och tomma (${misses.length})` : misses.length === 1 ? "Bara felet" : `Bara de ${misses.length} felen`}</button>
        </div>
      )}
      <div className={exam && !done ? "pass-bar timed" : "pass-bar"}>
        {exam && (
          <div>
            {!done && passLimit(run) < Infinity && <Countdown until={run.startedAt + passLimit(run) * 1000} low={300} onEnd={finish} />}
            <div className="switch" role="group" aria-label="Delprov">
              {parts.map(({ id, name }) => (
                <button key={id} type="button" aria-pressed={id === task.part} onClick={() => go(tasks.findIndex((other) => other.part === id))}>{name}</button>
              ))}
            </div>
          </div>
        )}
        <div className="numbers" role="group" aria-label="Uppgifter">
          {tasks.map((other, at) => {
            if (exam && other.part !== task.part) return null;
            const known = exam ? done : run.picks[at] !== null;
            const state = known ? (right(at) ? "right" : run.picks[at] === null ? "skipped" : "wrong") : run.picks[at] === null ? "" : "given";
            const label = { right: "rätt", wrong: "fel", skipped: "obesvarad", given: "besvarad", "": "obesvarad" }[state];
            return <button key={other.id} type="button" className={state} aria-current={at === i ? "step" : undefined} aria-label={`Uppgift ${at + 1}, ${label}`} onClick={() => go(at)}>{at + 1}</button>;
          })}
        </div>
      </div>
      <article className="paper" key={sheetOf(task)?.id ?? task.id} ref={page} tabIndex={-1} aria-label={`Uppgift ${i + 1}`}>
        <header>
          <h2 className={exam ? undefined : "sr"}>{exam ? `Uppgift ${i + 1}` : `Fråga ${i + 1} av ${tasks.length}`}</h2>
          {!exam && <Stopwatch round={`${run.name} ${run.startedAt}`} minutes={minutesFor(tasks)} done={!open} />}
          <span>{exam && !done ? `${part.name}: ungefär ${part.minutes} min` : task.mek?.topic ?? (task.reading ? `${task.reading.text.topic} · ${LEVEL_NAMES[levelOf(task) - 1]}` : task.quant ? `${task.quant.item.topic} · ${LEVEL_NAMES[levelOf(task) - 1]}` : part.name)}</span>
        </header>
        <Body key={task.id} task={task} tasks={tasks} run={run} revealed={revealed} known={(at) => done || (!exam && run.picks[at] !== null)} title={exam || tasks.some(({ reading }) => reading?.text !== task.reading?.text)} pick={pick} />
        <footer>
          <button type="button" className="quiet" disabled={back === undefined} onClick={() => back !== undefined && go(back)}>{onlyWrong ? "Förra felet" : "Föregående"}</button>
          <RemarkHere />
          {below && (after !== undefined || !exam) ? (
            <button type="button" className="main" onClick={toQuestion}>Till frågan</button>
          ) : after !== undefined ? (
            <button type="button" className="main" onClick={() => go(after)}>{onlyWrong ? "Nästa fel" : "Nästa"}{run.picks[i] !== null && <kbd aria-hidden="true">Enter</kbd>}</button>
          ) : exam && !done ? (
            <span className="hand-in"><Confirm className="main" label="Lämna in" {...handIn} /></span>
          ) : !exam && open > 0 ? (
            <button type="button" className="main" disabled={run.picks[i] === null && open === 1} onClick={() => go(run.picks.indexOf(null))}>Nästa</button>
          ) : (
            <button type="button" className="main" onClick={exam ? leave : showOutcome}>{exam ? "Välj nytt provpass" : "Se resultatet"}</button>
          )}
        </footer>
      </article>
      {!exam && !open && (
        <div className="outcome" ref={outcome}>
          <Finale marks={tasks.map((_, at) => right(at))} note={note}>
            {onward && <button type="button" className="main" onClick={onward}>{names.onward}</button>}
            {names.list && <button type="button" className={onward ? "quiet" : "main"} onClick={leave}>{names.list}</button>}
          </Finale>
          {result}
          <Offer />
        </div>
      )}
      {exam && done && <div className="go"><button type="button" className="plain" onClick={leave}>Välj nytt provpass</button></div>}
      {!done && (exam || open > 0) && (
        <div className="go">
          {exam && after !== undefined && <Confirm className="quiet" label="Lämna in nu" {...handIn} />}
          {exam ? <Confirm className="plain" label="Avbryt passet" sure="Ja, avbryt utan resultat" onConfirm={leave} /> : <button type="button" className="plain" onClick={leave}>{names.leave}</button>}
        </div>
      )}
    </div>
  );
}

/** Saves an answer to a question of any kind, where its results are kept. */
export function useAnswer() {
  const [, setReading] = useStored<WordResults>(READING_RESULTS_KEY, {}, isWordResults);
  const [, setWords] = useStored<WordResults>(WORD_RESULTS_KEY, {}, isWordResults);
  const [, setQuant] = useStored<WordResults>(QUANT_RESULTS_KEY, {}, isWordResults);
  const [, setDeck] = useStored<Deck>(MEMORY_KEY, {}, isDeck);
  const [, setProgress] = useProgress();
  return (task: Task, option: number) => {
    const right = option === task.answer;
    countAnswers();
    if (task.mek) {
      setProgress((before) => recordAnswer(before, task.mek!.id, right));
      if (!right) void repeatWordsFrom([task.mek]);
    } else if (task.word) {
      setWords((before) => withResult(before, task.word!.word, right));
      // A missed word goes straight into the repetition.
      if (!right) setDeck((before) => review(before, task.word!.word, Rating.Again, Date.now()));
    } else (task.quant ? setQuant : setReading)((before) => withResult(before, task.id, right));
  };
}

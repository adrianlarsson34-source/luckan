import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Rating, review, type Deck } from "../core/memory.ts";
import { Finale } from "./Finale.tsx";
import { Leave } from "./Leave.tsx";
import { countAnswers } from "./days.ts";
import { aroundGap, buildPasses, buildUnits, mekTask, PARTS, PER_PART, readingTasks, wordTask, type PartId, type ReadingText, type Task } from "../core/reading.ts";
import { decimal, estimate, VERBAL } from "../core/scale.ts";
import type { MekItem } from "../core/types.ts";
import { WORD_LETTERS, type Word, type WordResults } from "../core/words.ts";
import rawTexts from "../data/reading.json";
import { Confirm } from "./Confirm.tsx";
import { Example } from "./Example.tsx";
import { Offer } from "./Offer.tsx";
import { Glosses } from "./Glosses.tsx";
import { bringUp, calm, isOnward, slotOf } from "./motion.ts";
import { MARKS, Question } from "./Question.tsx";
import { TimeChoice, useTime } from "./Pace.tsx";
import { Choice, minutesText } from "./Setup.tsx";
import { isPassResults, isSavedRun, newRun, PASS_KEY, passLimit, PASS_RESULTS_KEY, READING_KEY, READING_RESULTS_KEY, sum, type PassResult, type Run } from "./run.ts";
import { rangeText } from "./Scale.tsx";
import { clock } from "./session.ts";
import { play } from "./sound.ts";
import { emptyProgress, isDeck, isProgress, isWordResults, load, MEMORY_KEY, recordAnswer, useStored, WORD_RESULTS_KEY, type Progress } from "./store.ts";
import { Synonyms } from "./Synonyms.tsx";
import { Countdown, Stopwatch } from "./Timer.tsx";
import { Why } from "./Why.tsx";
import { repeatWordsFrom } from "./words.tsx";

const TEXTS = rawTexts as ReadingText[];
const UNITS = buildUnits(TEXTS);
const toTop = () => window.scrollTo({ top: 0, behavior: "instant" });
/** The text named in the address, after a slash. */
const openText = () => location.hash.split("/")[1] ?? "";
/** A gap, together with a comma or full stop that must not end up alone on the next line. */
const GAPS = /(\[\d\][.,;:!?)”’]*)/;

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
  return (
    <ol className={task.part === "ord" ? "options five" : "options one"}>
      {order.map((option, slot) => {
        const right = option === task.answer;
        const state = !revealed ? (option === chosen ? " chosen" : "") : right ? " right" : option === chosen ? " wrong" : " out";
        return (
          <li key={option}>
            <button type="button" className={`option${state}`} disabled={revealed} aria-pressed={option === chosen} onClick={() => pick(option)}>
              <b>{WORD_LETTERS[slot]}</b><span lang={task.part === "elf" ? "en" : undefined}>{task.options[option]}</span>
            </button>
            {revealed && question && <p className="why">{right ? question.why : question.wrong[option]}</p>}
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
    const { word, exam, example, synonyms } = task.word;
    return (
      <>
        <p className={word.length > 14 ? "asked long" : "asked"}>{word}</p>
        <Options task={task} order={order} chosen={chosen} revealed={revealed} pick={pick} />
        {revealed && <p className="verdict"><Synonyms of={synonyms} />{exam && <span className="from">Kom på provet {exam}</span>}{example && <Example text={example} />}</p>}
        {status}
      </>
    );
  }
  const { text, number } = task.reading!;
  const { question } = text.questions[number - 1]!;
  const show = (selector: string) => document.querySelector(`.read ${selector}`)?.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: selector === "mark" ? "center" : "start" });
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
  const toQuestion = () => page.current!.querySelector(".ask")!.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "start" });
  const outcome = useRef<HTMLDivElement>(null);
  const showOutcome = () => outcome.current!.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "start" });
  const parts = PARTS.filter(({ id }) => tasks.some(({ part }) => part === id));
  const right = (at: number) => run.picks[at] === tasks[at]!.answer;

  const pick = (option: number) => {
    if (revealed) return;
    play(exam ? "flip" : option === task.answer ? "right" : "wrong");
    set({ ...run, picks: run.picks.with(i, option) });
    if (!exam) answer(task, option);
  };

  useEffect(() => {
    const before = shown.current;
    shown.current = task;
    // A test that was just handed in shows the result first.
    if (before === task || handed.current !== done) return void (handed.current = done);
    const element = page.current!;
    element.focus({ preventScroll: true });
    // The next question to the same text starts at the question, so that the visitor need not pass the text again.
    const same = before.reading && before.reading.text === task.reading?.text;
    bringUp(same ? element.querySelector(".ask")! : element);
  }, [task, done]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || (event.target as HTMLElement).closest("input, select")) return;
      const option = run.orders[i]![slotOf(event)];
      if (option !== undefined) pick(option);
      else if (isOnward(event) && run.picks[i] !== null && after !== undefined) {
        event.preventDefault();
        go(after);
      }
      else if (event.key === "ArrowRight" && after !== undefined) go(after);
      else if (event.key === "ArrowLeft" && back !== undefined) go(back);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const handIn = { needed: open > 0, question: `${open} ${open === 1 ? "uppgift" : "uppgifter"} saknar svar.`, sure: "Lämna in ändå", onConfirm: finish };
  const part = PARTS.find(({ id }) => id === task.part)!;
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
      <article className="paper" key={task.reading?.text.id ?? task.id} ref={page} tabIndex={-1} aria-label={`Uppgift ${i + 1}`}>
        <header>
          <h2 className={exam ? undefined : "sr"}>{exam ? `Uppgift ${i + 1}` : `Fråga ${i + 1} av ${tasks.length}`}</h2>
          {!exam && <Stopwatch round={`${run.name} ${run.startedAt}`} minutes={minutesFor(tasks)} done={!open} />}
          <span>{exam && !done ? `${part.name}: ungefär ${part.minutes} min` : task.mek?.topic ?? (task.reading ? `${task.reading.text.topic} · ${LEVEL_NAMES[levelOf(task) - 1]}` : part.name)}</span>
        </header>
        <Body key={task.id} task={task} tasks={tasks} run={run} revealed={revealed} known={(at) => done || (!exam && run.picks[at] !== null)} title={exam || tasks.some(({ reading }) => reading?.text !== task.reading?.text)} pick={pick} />
        <footer>
          <button type="button" className="quiet" disabled={back === undefined} onClick={() => back !== undefined && go(back)}>{onlyWrong ? "Förra felet" : "Föregående"}</button>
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

/** Where each subtest is practised on its own. */
const PRACTICE: Record<PartId, string> = { ord: "ordkort", las: "las", mek: "trana", elf: "elf" };

function PassScore({ right, asked, answered, seconds, late, missed }: { right: number[]; /** Which parts the visitor chose. */ asked: boolean[]; /** Whether the time ran out. */ late: boolean; /** Whether anything was answered in each part. */ answered: boolean[]; seconds: number; /** Words that went wrong and are now in the repetition. */ missed: number }) {
  // A part that was skipped says nothing about what the visitor can do.
  const least = Math.min(...right.filter((_, i) => answered[i]));
  const weak = PARTS.filter((_, i) => answered[i] && right[i] === least);
  const total = sum(right);
  const questions = asked.filter(Boolean).length * PER_PART;
  const whole = asked.every(Boolean);
  const guess = estimate(total, questions);
  return (
    <div className="level" role="status">
      <strong><small>ca </small>{decimal(guess.score)}</strong>
      <div>
        <p><b>{total} av {questions} rätt på {clock(seconds)}.</b> {late && "Tiden tog slut, så passet lämnades in. "}Ungefär så mycket motsvarar det i normerad poäng med tabellen från {VERBAL.name}.{rangeText(guess)} {whole ? "På riktiga provet räknas två verbala pass ihop." : "Det gäller om hela verbala delen gick lika bra."}</p>
        <ul className="by-part">{PARTS.map(({ id, name }, i) => asked[i] && <li key={id}><span>{name}</span> <b>{right[i]} av {PER_PART}</b></li>)}</ul>
        {weak.length === 1 && least < PER_PART && answered.filter(Boolean).length > 1 && <p>Du har mest att vinna på <a href={`#${PRACTICE[weak[0]!.id]}`}>{weak[0]!.name}</a>.</p>}
        {missed > 0 && <p>{missed === 1 ? "Ordet du missade ligger" : `De ${missed} ord du missade ligger`} nu bland <a href="#ordkort">dina repetitioner</a>.</p>}
      </div>
    </div>
  );
}

/** Saves an answer to a question of any kind, where its results are kept. */
export function useAnswer() {
  const [, setReading] = useStored<WordResults>(READING_RESULTS_KEY, {}, isWordResults);
  const [, setWords] = useStored<WordResults>(WORD_RESULTS_KEY, {}, isWordResults);
  const [, setDeck] = useStored<Deck>(MEMORY_KEY, {}, isDeck);
  const [, setProgress] = useStored<Progress>("luckan.progress", emptyProgress, isProgress);
  return (task: Task, option: number) => {
    const right = option === task.answer;
    countAnswers();
    const mark = (before: WordResults, name: string) => ({ ...before, [name]: { first: before[name]?.first ?? right, last: right } });
    if (task.mek) {
      setProgress((before) => recordAnswer(before, task.mek!.id, right));
      if (!right) void repeatWordsFrom([task.mek]);
    } else if (task.word) {
      setWords((before) => mark(before, task.word!.word));
      // A missed word goes straight into the repetition.
      if (!right) setDeck((before) => review(before, task.word!.word, Rating.Again, Date.now()));
    } else setReading((before) => mark(before, task.id));
  };
}

/** Reading practice and whole tests. Loaded when it is first opened, since the texts are long. */
export default function Reading({ view, words, mekTests }: { view: "las" | "elf" | "helprov"; words: Word[]; mekTests: MekItem[][] }) {
  const passes = useMemo(() => buildPasses(words, mekTests, TEXTS), [words, mekTests]);
  const byId = useMemo(
    () => new Map([...words.map(wordTask), ...mekTests.flat().map(mekTask), ...TEXTS.flatMap(readingTasks)].map((task) => [task.id, task])),
    [words, mekTests],
  );
  /** The questions may have changed since the run was saved. */
  const usable = (run: Run | null) => isSavedRun(run) && (run?.ids.every((id, i) => byId.get(id)?.options.length === run.orders[i]!.length) ?? true);
  const exam = view === "helprov";
  const [run, setRun] = useStored<Run | null>(exam ? PASS_KEY : READING_KEY, null, usable);
  const [results, setResults] = useStored<PassResult[]>(PASS_RESULTS_KEY, [], isPassResults);
  const [reading] = useStored<WordResults>(READING_RESULTS_KEY, {}, isWordResults);
  const answer = useAnswer();

  /** A whole test that is handed in is kept, so that the visitor can come back to the answers, but it does not open by itself. */
  const [look, setLook] = useState(false);
  const done = exam && run?.finishedAt !== undefined;

  const start = (name: Run["name"], tasks: Task[], seconds?: number) => {
    setRun(newRun(name, tasks, Date.now(), seconds));
    setLook(true);
    toTop();
  };
  const leave = () => {
    if (run?.finishedAt) setLook(false);
    else setRun(null);
    toTop();
    if (exam || !openText()) return;
    // The list is one step back, unless the visitor came straight to the text.
    if ((history.state as { fromList?: boolean } | null)?.fromList) history.back();
    else history.replaceState(null, "", `#${view}`);
  };
  const finish = () => {
    const running = load<Run | null>(PASS_KEY, null, usable);
    if (!running || running.finishedAt) return;
    toTop();
    // A test that was opened and left says nothing about the visitor.
    if (running.picks.every((pick) => pick === null)) return setRun(null);
    const at = Date.now();
    const tasks = running.ids.map((id) => byId.get(id)!);
    setRun({ ...running, finishedAt: at, current: 0 });
    setLook(true);
    tasks.forEach((task, i) => running.picks[i] !== null && answer(task, running.picks[i]!));
    // Only a whole test can be compared with the others.
    if (running.ids.length === PARTS.length * PER_PART) setResults((before) => [...before, { pass: running.name as number, ids: running.ids, right: rightByPart(tasks, running), seconds: secondsOf(running, at), at }]);
  };
  useEffect(() => () => setLook(false), [exam]);

  const [chosen, setChosen] = useState<PartId[]>(() => PARTS.map(({ id }) => id));
  const [off, setOff] = useState(false);
  const { times } = useTime();
  const pace = off ? 0 : times;
  const picked = PARTS.filter(({ id }) => chosen.includes(id));
  const seconds = Math.round(picked.reduce((all, { minutes }) => all + minutes * 60, 0) * pace);
  const [length, setLength] = useState<Length>("all");
  const units = UNITS.filter(({ part }) => part === view);
  const open = (id: string) => {
    // Where in the list it was, so that the way back leads there.
    history.replaceState({ ...(history.state as object | null), from: scrollY }, "");
    start(id, units.find((unit) => unit.id === id)!.tasks);
    history.pushState({ fromList: true }, "", `#${view}/${id}`);
  };
  // A text that is finished has nothing left to come back to, unless its address was opened.
  useLayoutEffect(() => {
    if (!exam && !openText() && run?.picks.every((pick) => pick !== null)) setRun(null);
  }, [exam, view]);
  // Each text has an address, so that the back button of the browser leads to the list and a text can be shared.
  useEffect(() => {
    if (exam) return;
    const follow = () => {
      // On the way to another page the text is kept, so that it can be opened again.
      if (location.hash.slice(1).split("/")[0] !== view) return;
      const id = openText();
      const named = units.find((unit) => unit.id === id);
      const now = load<Run | null>(READING_KEY, null, usable);
      if (named && now?.name !== id) start(named.id, named.tasks);
      else if (!id && now) {
        const from = (history.state as { from?: number } | null)?.from ?? 0;
        flushSync(() => setRun(null));
        window.scrollTo({ top: from, behavior: "instant" });
      }
    };
    const here = load<Run | null>(READING_KEY, null, usable);
    if (openText()) follow();
    // A text that was left half done is opened again, with the list one step back.
    else if (here && units.some(({ id }) => id === here.name)) history.pushState({ fromList: true }, "", `#${view}/${here.name}`);
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, [exam]);
  const unit = units.find(({ id }) => id === run?.name);
  const isRead = ({ tasks }: (typeof units)[number]) => tasks.every(({ id }) => reading[id]);
  if (run && (exam ? !done || look : unit)) {
    const at = units.indexOf(unit!);
    const following = exam ? undefined : [...units.slice(at + 1), ...units.slice(0, at)].find((other) => !isRead(other));
    const tasks = run.ids.map((id) => byId.get(id)!);
    return (
      <section className="page at-work">
        <h1>{exam ? `Helt provpass ${run.name}` : unit!.title}</h1>
        <Player
          run={run} tasks={tasks} exam={exam} set={setRun} answer={answer} finish={finish} leave={leave} onward={following && (() => { start(following.id, following.tasks); history.replaceState(history.state, "", `#${view}/${following.id}`); })}
          note="Tryck på en siffra ovanför texten för att läsa förklaringen igen."
          result={exam ? <PassScore asked={PARTS.map(({ id }) => tasks.some((task) => task.part === id))} late={secondsOf(run, run.finishedAt ?? 0) >= passLimit(run)} right={rightByPart(tasks, run)} seconds={secondsOf(run, run.finishedAt ?? 0)} answered={PARTS.map(({ id }) => tasks.some((task, i) => task.part === id && run.picks[i] !== null))} missed={tasks.filter((task, i) => task.word && run.picks[i] !== null && run.picks[i] !== task.answer).length} /> : (
            <Glosses texts={[...new Set(tasks.map((task) => task.reading!.text))]} words={words} />
          )}
        />
      </section>
    );
  }

  if (exam) {
    return (
      <section className="page">
        <h1>Helt provpass</h1>
        <p className="lead">Välj delar och tid, och tryck sedan på ett pass. Klockan startar direkt, och svaren visas när du har lämnat in. Texterna är samma som under <a href="#lasa">Öva läsning</a>, så gör provpassen först om du vill veta din riktiga nivå.</p>
        {done && <div className="go"><button type="button" className="quiet" onClick={() => { setLook(true); toTop(); }}>Se svaren från provpass {run!.name} igen</button></div>}
        <div className="setup">
          <Choice name="Delar">
            <div className="chips" role="group" aria-label="Delar">
              {PARTS.map(({ id, name }) => <button key={id} type="button" aria-pressed={chosen.includes(id)} disabled={chosen.length === 1 && chosen[0] === id} onClick={() => setChosen(chosen.includes(id) ? chosen.filter((other) => other !== id) : [...chosen, id])}>{name}</button>)}
            </div>
          </Choice>
          <Choice name="Tid"><TimeChoice off={off} setOff={setOff} /></Choice>
        </div>
        <h2 className="ready">Välj ett pass</h2>
        <p role="status"><b>{picked.length * PER_PART} uppgifter {pace ? `på ${minutesText(seconds)}` : "utan klocka"}.</b></p>
        <ul className="tests">
          {passes.map((tasks, i) => {
            const ids = tasks.map(({ id }) => id).join();
            const best = Math.max(-1, ...results.filter((result) => result.ids.join() === ids).map((result) => sum(result.right)));
            return (
              <li key={i}>
                <button type="button" onClick={() => start(i + 1, tasks.filter(({ part }) => chosen.includes(part)), seconds)}>
                  <b aria-hidden="true">{i + 1}</b>
                  <strong>Provpass {i + 1}</strong>
                  <span>{best >= 0 ? `Bäst: ${best} av 40` : "Inte gjort"}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <Why title="Varför 55 minuter?" part="klockan">Så lång tid får du på riktiga provet. Att hinna är en del av svårigheten, och den kan du bara öva på med hela pass.</Why>
      </section>
    );
  }

  return (
    <section className="page">
      <h1>{view === "las" ? "Läsförståelse på svenska" : "Läsförståelse på engelska"}</h1>
      <p className="lead">Välj en text och ta den tid du behöver. När du har svarat ser du varför, och var i texten det står. Hur svåra frågorna är har vi själva bedömt.</p>
      {units.some(isRead) && <p><b>{units.filter(isRead).length} av {units.length} texter lästa.</b> De ligger sist i listan.</p>}
      <div className="chips" role="group" aria-label="Visa">
        {(Object.keys(LENGTHS) as Length[]).filter((name) => name === "all" || units.some((unit) => lengthOf(unit) === name)).map((name) => (
          <button key={name} type="button" aria-pressed={length === name} onClick={() => setLength(name)}>{LENGTHS[name]}</button>
        ))}
      </div>
      <Choice name="Tid"><TimeChoice /></Choice>
      <ul className="texts">
        {units.filter((unit) => length === "all" || lengthOf(unit) === length).toSorted((a, b) => Number(isRead(a)) - Number(isRead(b))).map(({ id, title, topic, tasks }) => {
          const answered = tasks.filter((task) => reading[task.id]);
          const right = answered.filter((task) => reading[task.id]!.last).length;
          return (
            <li key={id}>
              <button type="button" onClick={() => open(id)}>
                <strong lang={view === "elf" && !id.endsWith("korta") ? "en" : undefined}>{title}</strong>
                <span>{topic}. {tasks.length} frågor, ca {Math.round(minutesFor(tasks) * times)} min.</span>
                <span>{levelsIn(tasks)}</span>
                <b>{answered.length ? `${right} av ${tasks.length} rätt` : "Ny"}</b>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const LEVEL_NAMES = ["Lätt", "Medel", "Svår"];
const levelOf = ({ reading }: Task) => reading!.text.questions[reading!.number - 1]!.level;
/** How hard the questions are, such as "1 lätt, 2 medel, 1 svår". */
const LENGTHS = { all: "Alla", short: "Korta", long: "Långa", cloze: "Lucktexter" } as const;
type Length = keyof typeof LENGTHS;
const lengthOf = ({ id, tasks }: { id: string; tasks: Task[] }): Length =>
  tasks[0]!.reading!.text.kind === "cloze" ? "cloze" : id.endsWith("korta") || tasks[0]!.reading!.text.kind === "short" ? "short" : "long";

const levelsIn = (tasks: Task[]) =>
  [["lätt", "lätta"], ["medel", "medel"], ["svår", "svåra"]]
    .map(([one, many], i) => [tasks.filter((task) => levelOf(task) === i + 1).length, one, many] as const)
    .flatMap(([count, one, many]) => (count ? `${count} ${count === 1 ? one : many}` : []))
    .join(", ");

/** The time the exam gives for as many questions of the same kind. */
const minutesFor = (tasks: Task[]) => Math.max(1, Math.round(sum(tasks.map((task) => PARTS.find(({ id }) => id === task.part)!.minutes)) / PER_PART));
const rightByPart = (tasks: Task[], run: Run) =>
  PARTS.map(({ id }: { id: PartId }) => tasks.filter((task, i) => task.part === id && run.picks[i] === task.answer).length);
const secondsOf = (run: Run, end: number) => Math.min(passLimit(run), Math.round((end - run.startedAt) / 1000));

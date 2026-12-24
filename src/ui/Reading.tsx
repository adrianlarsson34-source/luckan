import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { buildPasses, buildUnits, mekTask, PARTS, PER_PART, readingTasks, wordTask, type PartId, type ReadingText, type Task } from "../core/reading.ts";
import { decimal, estimate, VERBAL } from "../core/scale.ts";
import type { MekItem } from "../core/types.ts";
import { type Word, type WordResults } from "../core/words.ts";
import rawTexts from "../data/reading.json";
import { Glosses } from "./Glosses.tsx";
import { toTop } from "./motion.ts";
import { TimeChoice, useTime } from "./Pace.tsx";
import { Choice, minutesText } from "./Setup.tsx";
import { isPassResults, isSavedRun, newRun, PASS_KEY, passLimit, PASS_RESULTS_KEY, READING_KEY, READING_RESULTS_KEY, sum, type PassResult, type Run } from "./run.ts";
import { rangeText } from "./Scale.tsx";
import { clock } from "./session.ts";
import { isWordResults, load, useStored } from "./store.ts";
import { Why } from "./Why.tsx";
import { levelOf, minutesFor, Player, useAnswer } from "./Player.tsx";

const TEXTS = rawTexts as ReadingText[];
const UNITS = buildUnits(TEXTS);
/** The text named in the address, after a slash. */
const openText = () => location.hash.split("/")[1] ?? "";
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

const LENGTHS = { all: "Alla", short: "Korta", long: "Långa", cloze: "Lucktexter" } as const;
type Length = keyof typeof LENGTHS;
const lengthOf = ({ id, tasks }: { id: string; tasks: Task[] }): Length =>
  tasks[0]!.reading!.text.kind === "cloze" ? "cloze" : id.endsWith("korta") || tasks[0]!.reading!.text.kind === "short" ? "short" : "long";

/** How hard the questions are, such as "1 lätt, 2 medel, 1 svår". */
const levelsIn = (tasks: Task[]) =>
  [["lätt", "lätta"], ["medel", "medel"], ["svår", "svåra"]]
    .map(([one, many], i) => [tasks.filter((task) => levelOf(task) === i + 1).length, one, many] as const)
    .flatMap(([count, one, many]) => (count ? `${count} ${count === 1 ? one : many}` : []))
    .join(", ");

const rightByPart = (tasks: Task[], run: Run) =>
  PARTS.map(({ id }: { id: PartId }) => tasks.filter((task, i) => task.part === id && run.picks[i] === task.answer).length);
const secondsOf = (run: Run, end: number) => Math.min(passLimit(run), Math.round((end - run.startedAt) / 1000));

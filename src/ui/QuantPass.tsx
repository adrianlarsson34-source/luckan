import { useState } from "react";
import { QUANT, QUANT_SETS, type QuantId } from "../core/quant.ts";
import { PASS_SECONDS, type Task } from "../core/reading.ts";
import { QUANTITATIVE } from "../core/scale.ts";
import { Chips } from "./Chips.tsx";
import { toTop } from "./motion.ts";
import { TimeChoice, useTime } from "./Pace.tsx";
import { PassScore } from "./PassScore.tsx";
import { Player, useAnswer } from "./Player.tsx";
import { tasksOf, usable } from "./QuantRound.tsx";
import { QUANT_TASKS } from "./quantTasks.ts";
import { isPassResults, newRun, QUANT_PASS_KEY, QUANT_PASS_RESULTS_KEY, rightByPart, secondsOf, sum, type PassResult, type Run } from "./run.ts";
import { Choice, minutesText } from "./Setup.tsx";
import { load, useStored } from "./store.ts";
import { Why } from "./Why.tsx";

const PASSES = Array.from({ length: QUANT_SETS }, (_, i) => QUANT.flatMap(({ id }) => QUANT_TASKS.filter(({ part, quant }) => part === id && quant!.item.set === i + 1)));
const PRACTICE: Record<QuantId, string> = { xyz: "kvant/xyz", kva: "kvant/kva", nog: "kvant/nog", dtk: "kvant/dtk" };

/** Whole quantitative tests with a clock. The solutions are shown when the test is handed in. */
export default function QuantPass() {
  const [run, setRun] = useStored<Run | null>(QUANT_PASS_KEY, null, usable);
  const [results, setResults] = useStored<PassResult[]>(QUANT_PASS_RESULTS_KEY, [], isPassResults);
  const answer = useAnswer();
  /** A test that is handed in is kept, so that the visitor can come back to the solutions, but it does not open by itself. */
  const [look, setLook] = useState(false);
  const [chosen, setChosen] = useState<QuantId[]>(() => QUANT.map(({ id }) => id));
  const [off, setOff] = useState(false);
  const { times } = useTime();
  const picked = QUANT.filter(({ id }) => chosen.includes(id));
  const seconds = off ? 0 : Math.round(sum(picked.map(({ minutes }) => minutes)) * 60 * times);
  const done = run?.finishedAt !== undefined;

  const start = (number: number, tasks: Task[]) => {
    setRun(newRun(number, tasks, Date.now(), seconds));
    setLook(true);
    toTop();
  };
  const leave = () => {
    if (done) setLook(false);
    else setRun(null);
    toTop();
  };
  const finish = () => {
    const running = load<Run | null>(QUANT_PASS_KEY, null, usable);
    if (!running || running.finishedAt) return;
    toTop();
    // A test that was opened and left says nothing about the visitor.
    if (running.picks.every((pick) => pick === null)) return setRun(null);
    const at = Date.now();
    const tasks = tasksOf(running);
    setRun({ ...running, finishedAt: at, current: 0 });
    setLook(true);
    tasks.forEach((task, i) => running.picks[i] !== null && answer(task, running.picks[i]!));
    // Only a whole test can be compared with the others.
    if (running.ids.length === PASSES[0]!.length) setResults((before) => [...before, { pass: running.name as number, ids: running.ids, right: rightByPart(QUANT, tasks, running), seconds: secondsOf(running, at), at }]);
  };

  if (run && (!done || look)) {
    const tasks = tasksOf(run);
    return (
      <section className="page at-work">
        <h1>Kvantitativt provpass {run.name}</h1>
        <Player run={run} tasks={tasks} exam set={setRun} answer={answer} finish={finish} leave={leave} result={<PassScore parts={QUANT} norm={QUANTITATIVE} practice={PRACTICE} run={run} tasks={tasks} />} />
      </section>
    );
  }
  return (
    <section className="page">
      <h1>Helt provpass</h1>
      <p className="lead">Välj delar och tid, och tryck sedan på ett pass. Klockan startar direkt, och lösningarna visas när du har lämnat in. Ha papper och penna framme, men ingen miniräknare. Uppgifterna är samma som när du övar <a href="#kvant">ett delprov i taget</a>, så gör passen först om du vill veta din riktiga nivå.</p>
      {done && <div className="go"><button type="button" className="quiet" onClick={() => { setLook(true); toTop(); }}>Se lösningarna från provpass {run!.name} igen</button></div>}
      <div className="setup">
        <Choice name="Delar"><Chips label="Delar" options={QUANT} chosen={chosen} set={setChosen} /></Choice>
        <Choice name="Tid"><TimeChoice off={off} setOff={setOff} /></Choice>
      </div>
      <h2 className="ready">Välj ett pass</h2>
      <p role="status"><b>{sum(picked.map(({ count }) => count))} uppgifter {seconds ? `på ${minutesText(seconds)}` : "utan klocka"}.</b></p>
      <ul className="tests">
        {PASSES.map((tasks, i) => {
          const best = Math.max(-1, ...results.filter(({ pass }) => pass === i + 1).map(({ right }) => sum(right)));
          return (
            <li key={i}>
              <button type="button" onClick={() => start(i + 1, tasks.filter(({ part }) => (chosen as string[]).includes(part)))}>
                <b aria-hidden="true">{i + 1}</b>
                <strong>Provpass {i + 1}</strong>
                <span>{best >= 0 ? `Bäst: ${best} av ${tasks.length}` : "Inte gjort"}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <Why title={`Varför ${PASS_SECONDS / 60} minuter?`} part="klockan">Så lång tid får du på riktiga provet, med 40 uppgifter i samma ordning som här. XYZ, KVA och NOG ska gå fort, så att du hinner läsa diagrammen i DTK i lugn och ro.</Why>
    </section>
  );
}

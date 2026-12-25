import { useEffect } from "react";
import { QUANT, type QuantId } from "../core/quant.ts";
import { toTop } from "./motion.ts";
import { Player, useAnswer } from "./Player.tsx";
import { startQuant } from "./QuantSetup.tsx";
import { QUANT_TASKS } from "./quantTasks.ts";
import { isSavedRun, newRun, QUANT_KEY, type Run } from "./run.ts";
import { useStored } from "./store.ts";

const BY_ID = new Map(QUANT_TASKS.map((task) => [task.id, task]));
/** The tasks may have changed since the round was saved. */
export const usable = (run: Run | null) => isSavedRun(run) && (run?.ids.every((id, i) => BY_ID.get(id)?.options.length === run.orders[i]!.length) ?? true);
export const tasksOf = (run: Run) => run.ids.map((id) => BY_ID.get(id)!);

/** A round of tasks from one part, with the solution after each. */
export default function QuantRound() {
  const [run, setRun] = useStored<Run | null>(QUANT_KEY, null, usable);
  const answer = useAnswer();
  useEffect(() => {
    if (!run?.ids.length) location.replace("#kvant");
  }, [run]);
  if (!run?.ids.length) return null;
  const tasks = tasksOf(run);
  const part = run.name as QuantId;
  const { name } = QUANT.find(({ id }) => id === part)!;
  const wrong = tasks.filter((task, i) => run.picks[i] !== null && run.picks[i] !== task.answer);
  const again = () => { setRun(newRun(part, wrong)); toTop(); };
  return (
    <section className="page at-work">
      <h1>{name}</h1>
      <Player
        key={run.startedAt} run={run} tasks={tasks} exam={false} set={setRun} answer={answer} finish={() => {}} home={`kvant/${part}`}
        leave={() => void (location.hash = `kvant/${part}`)}
        onward={() => { startQuant(part, { count: run.ids.length < 3 ? 6 : run.ids.length }); toTop(); }}
        names={{ onward: "Nya uppgifter", list: `Till ${name}`, leave: "Ändra valen" }}
        note="Tryck på en siffra högst upp för att läsa en lösning igen."
        result={wrong.length > 0 && <div className="go"><button type="button" className="quiet" onClick={again}>{wrong.length === 1 ? "Gör om den du missade" : `Gör om de ${wrong.length} du missade`}</button></div>}
      />
    </section>
  );
}

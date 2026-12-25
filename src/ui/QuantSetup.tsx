import { useState } from "react";
import { pickQuant, QUANT, type QuantId } from "../core/quant.ts";
import type { WordResults } from "../core/words.ts";
import { Choose } from "./Choose.tsx";
import { TimeChoice, useTime } from "./Pace.tsx";
import { QUANT_TASKS } from "./quantTasks.ts";
import { isSavedRun, newRun, QUANT_KEY, QUANT_RESULTS_KEY, type Run } from "./run.ts";
import { Choice, COUNT } from "./Setup.tsx";
import { isWordResults, load, save, useStored } from "./store.ts";

const LEVELS = ["Blandat", "Lätt", "Medel", "Svår"];
const isMissed = (results: WordResults, id: string) => results[id]?.last === false;

/** Starts a round with new tasks first. */
export function startQuant(part: QuantId, { count, level = 0, missed = false }: { count: number; level?: number; missed?: boolean }) {
  const results = load<WordResults>(QUANT_RESULTS_KEY, {}, isWordResults);
  const fitting = fittingTasks(part, level, missed, results);
  const byId = new Map(fitting.map((task) => [task.id, task]));
  const picked = pickQuant(fitting.map(({ quant }) => quant!.item), results, count);
  save(QUANT_KEY, newRun(part, picked.map(({ id }) => byId.get(id)!)));
}
const fittingTasks = (part: QuantId, level: number, missed: boolean, results: WordResults) =>
  QUANT_TASKS.filter((task) => task.part === part && (!level || task.quant!.item.level === level) && (!missed || isMissed(results, task.id)));

/** Everything the visitor may choose before a round in one of the four parts. */
export default function QuantSetup({ part }: { part: QuantId }) {
  const [results] = useStored<WordResults>(QUANT_RESULTS_KEY, {}, isWordResults);
  const [run] = useStored<Run | null>(QUANT_KEY, null, isSavedRun);
  const { times } = useTime();
  // The questions in DTK belong together, three to each page of diagrams.
  const counts = part === "dtk" ? [3, 6, 12, 24] : [5, 10, 20, 30];
  const [count, setCount] = useState(part === "dtk" ? 6 : COUNT);
  const [level, setLevel] = useState(0);
  const [onlyMissed, setOnlyMissed] = useState(false);
  const wrong = QUANT_TASKS.filter((task) => task.part === part && isMissed(results, task.id)).length;
  const missed = onlyMissed && wrong > 0;
  const found = fittingTasks(part, level, missed, results);
  const size = Math.min(count, found.length);
  const { minutes, count: per } = QUANT.find(({ id }) => id === part)!;
  const left = run?.name === part && run.picks.some((pick) => pick !== null) && run.picks.includes(null);
  return (
    <>
      {left && <div className="go"><a className="main sun" href={`#rakna/${part}`}>Fortsätt din omgång, {run.picks.filter((pick) => pick !== null).length} av {run.ids.length} klara</a></div>}
      <div className="setup">
        <Choice name="Antal uppgifter"><Choose label="Antal uppgifter" options={counts.map((id) => ({ id, name: String(id) }))} chosen={count} onChoose={setCount} /></Choice>
        {part !== "dtk" && <Choice name="Svårighet"><Choose label="Svårighet" options={LEVELS.map((name, id) => ({ id, name }))} chosen={level} onChoose={setLevel} /></Choice>}
        <Choice name="Tid"><TimeChoice /></Choice>
        {wrong > 0 && <Choice name="Vilka uppgifter"><Choose label="Vilka uppgifter" options={[{ id: "nya", name: "Nya först" }, { id: "missade", name: `Bara de jag missat (${wrong})` }]} chosen={missed ? "missade" : "nya"} onChoose={(id) => setOnlyMissed(id === "missade")} /></Choice>}
        <div className="begin">
          <button type="button" className="main" disabled={!size} onClick={() => { startQuant(part, { count, level, missed }); location.hash = `rakna/${part}`; }}>Börja</button>
          <p role="status">
            {!size ? "Det finns inga sådana uppgifter. Ändra ett av valen." : `${size === 1 ? "1 uppgift" : `${size} uppgifter`}, ungefär ${Math.max(1, Math.round((size * minutes * times) / per))} min på provet. Lösningen visas direkt efter varje svar.${size < count ? " Fler finns inte med de valen." : ""}`}
          </p>
        </div>
      </div>
    </>
  );
}

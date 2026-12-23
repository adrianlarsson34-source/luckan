import { durationText, type Days } from "../core/days.ts";
import { statusOf, type Deck } from "../core/memory.ts";
import { longestRow, milestones, nextStep, type Milestones as Kind } from "../core/milestones.ts";
import { sum } from "./run.ts";

const number = (value: number) => value.toLocaleString("sv-SE");

/** What is left to the next step, in words. */
function left(kind: Kind): string {
  const next = nextStep(kind);
  if (!next) return "Alla klara";
  // A row that was broken starts over, so what is left would say too little.
  if (kind.name === "Dagar i rad") return `Längst hittills: ${kind.value} ${kind.unit[kind.value === 1 ? 0 : 1]}`;
  if (kind.name === "Timmar") return `${durationText(Math.ceil((next.left * 3600) / 60) * 60)} kvar till ${next.step}`;
  return `${number(next.left)} ${kind.unit[next.left === 1 ? 0 : 1]} kvar till ${number(next.step)}`;
}

/** Steps that fill up as the visitor practises. A step that has been reached stays. */
export function Milestones({ active, time, answers, deck }: { active: Days; time: Days; answers: Days; deck: Deck }) {
  const known = Object.values(deck).filter((memory) => ["known", "learned"].includes(statusOf(memory))).length;
  const kinds = milestones({ row: longestRow(active), seconds: sum(Object.values(time)), answers: sum(Object.values(answers)), known });
  return (
    <div className="paper milestones">
      <h2>Milstolpar</h2>
      <ul>
        {kinds.map((kind) => {
          const next = nextStep(kind);
          return (
            <li key={kind.name}>
              <p><b>{kind.name}</b> <span>{left(kind)}</span></p>
              <div role="img" aria-label={`${next ? next.at : kind.steps.length} av ${kind.steps.length} milstolpar klara`}>
                {kind.steps.map((step, i) => {
                  const done = !next || i < next.at;
                  return <i key={step} className={done ? "done" : undefined}>{next?.at === i && <u style={{ width: `${100 * next.share}%` }} />}<span>{number(step)}</span></i>;
                })}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

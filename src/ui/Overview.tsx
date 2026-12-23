import { PART_QUESTIONS } from "../core/scale.ts";
import type { Part } from "./Scale.tsx";
import { ENOUGH, type Tries } from "./store.ts";

export interface PartTries { id: Part; name: string; tries: Tries; href: string }

/** The four subtests side by side, as the number of right answers to expect on a real test, and where most is to be gained. */
export function Compared({ parts, show }: { parts: PartTries[]; show(part: Part): void }) {
  const expected = ({ right, total }: Tries) => Math.round((right / total) * PART_QUESTIONS);
  const known = parts.filter(({ tries }) => tries.total >= ENOUGH);
  const [weakest] = known.toSorted((a, b) => a.tries.right / a.tries.total - b.tries.right / b.tries.total);
  const even = known.length > 1 && known.every(({ tries }) => expected(tries) === expected(weakest!.tries));
  return (
    <div className="paper compared">
      <h2>Så många rätt av {PART_QUESTIONS} skulle du få</h2>
      <p>Räknat på hur det gick första gången du såg varje fråga. Tryck på ett delprov för att se mer.</p>
      <ul>
        {parts.map(({ id, name, tries }) => {
          const enough = tries.total >= ENOUGH;
          return (
            <li key={id}>
              <button type="button" className={known.length > 1 && !even && weakest?.id === id ? "bar weakest" : "bar"} onClick={() => show(id)}>
                <span>{name}</span>
                <i><b style={{ width: enough ? `${(100 * tries.right) / tries.total}%` : 0 }} /></i>
                <span>{enough ? `ca ${expected(tries)}` : `${ENOUGH - tries.total} svar till`}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {known.length > 1 && !even && <p><b>Du har mest att vinna på {weakest!.name}.</b> Varje delprov har lika många frågor, så det är lättast att höja poängen där du missar mest.</p>}
      {known.length > 1 && !even && <a className="main" href={weakest!.href}>Öva {weakest!.name}</a>}
    </div>
  );
}

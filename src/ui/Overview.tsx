import { QUANT_KINDS, VERBAL_KINDS, type Kind } from "../core/history.ts";
import { expected, mostToGain, QUESTIONS } from "../core/scale.ts";
import { KIND } from "./kinds.ts";
import { ENOUGH, type Tries } from "./store.ts";

const HALVES = [{ name: "Verbala delen", kinds: VERBAL_KINDS }, { name: "Kvantitativa delen", kinds: QUANT_KINDS }];

/** The eight subtests side by side, as the number of right answers to expect on a real exam, and where most is to be gained. */
export function Compared({ tries, show }: { tries: Record<Kind, Tries>; show(kind: Kind): void }) {
  const known = HALVES.flatMap(({ kinds }) => kinds.map((id) => ({ id, tries: tries[id] }))).filter((part) => part.tries.total >= ENOUGH);
  const wrong = known.map((part) => QUESTIONS[part.id] - expected(part.id, part.tries));
  const most = known.length > 1 && new Set(wrong).size > 1 ? mostToGain(known)!.id : null;
  return (
    <div className="paper compared">
      <h2>Så många rätt skulle du få på provet</h2>
      <p>Räknat på hur det gick första gången du såg varje fråga. Tryck på ett delprov för att se mer.</p>
      <div className="split">
        {HALVES.map(({ name, kinds }) => (
          <div key={name}>
            <h3>{name}</h3>
            <ul>
              {kinds.map((kind) => {
                const { right, total } = tries[kind];
                const enough = total >= ENOUGH;
                return (
                  <li key={kind}>
                    <button type="button" className={most === kind ? "bar weakest" : "bar"} onClick={() => show(kind)}>
                      <span>{KIND[kind].name}</span>
                      <i><b style={{ width: enough ? `${(100 * right) / total}%` : 0 }} /></i>
                      <span>{enough ? `ca ${expected(kind, tries[kind])} av ${QUESTIONS[kind]}` : `${ENOUGH - total} svar till`}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      {most && <p><b>Du har mest att vinna på {KIND[most].name}.</b> Där skulle du missa flest frågor på provet.</p>}
      {most && <a className="main" href={KIND[most].href}>Öva {KIND[most].name}</a>}
    </div>
  );
}

import { useState } from "react";
import { PARTS, partsOf, variantIn, type WordPart } from "../core/parts.ts";
import type { Word } from "../core/words.ts";

const KINDS = { start: "Först i ordet", rot: "Ordstammar", slut: "Sist i ordet" } as const;
type Kind = keyof typeof KINDS;

/** Words that show what the page is for. */
const TAKEN_APART = [
  { pieces: [["retro", "bakåt"], ["spekt", "se"], ["iv", "som gör"]], word: "retrospektiv", meaning: "tillbakablickande" },
  { pieces: [["a", "utan"], ["morf", "form"]], word: "amorf", meaning: "utan fast form" },
  { pieces: [["xeno", "främmande"], ["fobi", "rädsla, avsky"]], word: "xenofobi", meaning: "främlingsfientlighet" },
  { pieces: [["omni", "allt"], ["potent", "som har makt"]], word: "omnipotent", meaning: "allsmäktig" },
] as const;

function Taken() {
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState(false);
  const { pieces, word, meaning } = TAKEN_APART[at]!;
  return (
    <div className="taken">
      <p>Vad betyder <b>{word}</b>? Titta på delarna.</p>
      <div className="pieces" key={word}>
        {pieces.map(([piece, says]) => <span key={piece}><b>{piece}</b><small>{says}</small></span>)}
        <span className={open ? "sum-up open" : "sum-up"} role="status">{open && <b>{meaning}</b>}</span>
      </div>
      <div className="go">
        {open
          ? <button type="button" className="main" onClick={() => { setAt((at + 1) % TAKEN_APART.length); setOpen(false); }}>Nästa ord</button>
          : <button type="button" className="main" onClick={() => setOpen(true)}>Visa betydelsen</button>}
      </div>
    </div>
  );
}

/** Parts that many words share, with words from the list that contain them. */
export function PartsPage({ words }: { words: Word[] }) {
  const [kind, setKind] = useState<Kind>("start");
  const [hidden, setHidden] = useState(false);
  /** Meanings shown one at a time while the rest are hidden. */
  const [shown, setShown] = useState<readonly string[]>([]);
  const [meanings] = useState(() => new Map(words.map(({ word, meaning }) => [word, meaning])));
  const id = ({ part, meaning }: WordPart) => `${part} ${meaning}`;
  const list = PARTS.filter((part) => part.kind === kind);
  return (
    <section className="page parts">
      <h1>Ordled</h1>
      <p className="lead">Många svåra ord är byggda av samma delar. Kan du delarna kan du ofta lista ut ord som du aldrig har sett förut.</p>
      <Taken />
      <div className="search">
        <div className="chips" role="group" aria-label="Var i ordet">
          {(Object.keys(KINDS) as Kind[]).map((name) => (
            <button key={name} type="button" aria-pressed={kind === name} onClick={() => { setKind(name); setShown([]); }}>{KINDS[name]}</button>
          ))}
        </div>
        <button type="button" className="quiet" aria-pressed={hidden} onClick={() => { setHidden(!hidden); setShown([]); }}>{hidden ? "Visa betydelserna" : "Dölj betydelserna och testa dig"}</button>
      </div>
      <ul className="part-list">
        {list.map((part) => {
          const covered = hidden && !shown.includes(id(part));
          return (
            <li key={id(part)}>
              <h2>{part.part}</h2>
              {covered
                ? <button type="button" className="covered" onClick={() => setShown([...shown, id(part)])}>Visa<span className="sr"> vad {part.part} betyder</span></button>
                : <p>{part.meaning}</p>}
              <dl>
                {[...part.words.map((word) => ({ word, meaning: meanings.get(word) })), ...(part.known ?? [])].map(({ word, meaning }) => (
                  <div key={word}><dt>{word}</dt>{!covered && <dd>{meaning}</dd>}</div>
                ))}
              </dl>
              {!covered && part.note && <p className="note">{part.note}</p>}
              <small>{part.origin}</small>
            </li>
          );
        })}
      </ul>
      <p className="trap"><b>Se upp.</b> Ett ord kan ha ändrat betydelse sedan det bildades, och ibland ser delen likadan ut utan att betyda samma sak. Använd delarna för att gissa när du inte kan ordet, inte i stället för att lära dig det.</p>
    </section>
  );
}

/** What a word is built of. Only for places where the answer is already shown. */
export function BuiltOf({ word }: { word: string }) {
  const parts = partsOf(word);
  return parts.length > 0 && (
    <span className="built"><small>Ordled</small> {parts.map((part, i) => <span key={part.part}>{i > 0 && " + "}<b>{variantIn(part, word)}</b> {part.meaning}</span>)}</span>
  );
}

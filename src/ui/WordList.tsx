import { useMemo, useState } from "react";
import { addSeen, comesBack, comesBackSoon, statusOf, type Deck } from "../core/memory.ts";
import { finder } from "../core/forms.ts";
import { partsOf } from "../core/parts.ts";
import type { Card } from "../core/words.ts";
import { Example } from "./Example.tsx";
import { number } from "./format.tsx";
import { BuiltOf } from "./Parts.tsx";
import { Also, Synonyms } from "./Synonyms.tsx";
import { STATUS_NAMES } from "./Wall.tsx";
import { useParts } from "./words.tsx";
import { isDeck, MEMORY_KEY, useStored } from "./store.ts";

const FILTERS = { all: "Alla", exam: "Från prov", ...STATUS_NAMES } as const;
type Filter = keyof typeof FILTERS;

/** Every word with its meaning, to look up or read through. */
export function WordList({ cards }: { cards: Card[] }) {
  const [deck, setDeck] = useStored<Deck>(MEMORY_KEY, {}, isDeck);
  const now = Date.now();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const sorted = useMemo(() => [...cards].sort((a, b) => a.word.localeCompare(b.word, "sv")), [cards]);
  const wanted = query.trim().toLocaleLowerCase("sv");
  const find = useMemo(() => finder(cards), [cards]);
  // The word itself comes first, also when it was written in another form: införlivades. Then words that begin like it.
  const found = useMemo(() => find(wanted), [find, wanted]);
  const rank = ({ word }: Card) => {
    const name = word.toLocaleLowerCase("sv");
    return name === wanted ? 0 : found.has(word) ? 1 : name.startsWith(wanted) ? 2 : name.includes(wanted) ? 3 : 4;
  };
  const matches = sorted.filter(({ word, meaning, synonyms, exam }) =>
    (filter === "all" || (filter === "exam" ? exam : statusOf(deck[word]) === filter)) && (found.has(word) || [word, meaning, ...(synonyms ?? [])].join(" ").toLocaleLowerCase("sv").includes(wanted)));
  const shown = wanted ? matches.sort((a, b) => rank(a) - rank(b)) : matches;
  const { limit, more } = useParts(shown.length, `${filter} ${wanted}`);
  return (
    <section className="page">
      <h1>Ordlista</h1>
      <div className="search">
        <label>
          Sök bland {number(cards.length)} ord
          <input id="word-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <div className="chips" role="group" aria-label="Visa">
          {(Object.keys(FILTERS) as Filter[]).map((id) => (
            <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>{FILTERS[id]}</button>
          ))}
        </div>
      </div>
      {shown.length ? (
        <>
        <dl className="glossary wide">
          {shown.slice(0, limit).map(({ word, meaning, also, synonyms, example, exam }) => (
            <div key={word}>
              <dt>{word}</dt>
              <dd>{meaning}</dd>
              {also && <dd><Also of={also} /></dd>}
              {synonyms && <dd><Synonyms of={synonyms} /></dd>}
              {partsOf(word).length > 0 && <dd><BuiltOf word={word} /></dd>}
              {example && <dd><Example text={example} /></dd>}
              {exam && <dd className="from">Kom på provet {exam}</dd>}
              {deck[word] && <dd className="next">{comesBackSoon(deck[word], now) ? "Dags att repetera" : `Kommer tillbaka ${comesBack(deck[word], now)}`}</dd>}
              {/* Its meaning has just been read, so it starts like a word that was answered right for the first time. */}
              {!deck[word] && <dd><button type="button" className="plain" onClick={() => setDeck((before) => addSeen(before, word, Date.now()))}>Öva på ordet<span className="sr"> {word}</span></button></dd>}
            </div>
          ))}
        </dl>
        {more}
        </>
      ) : (
        <p role="status">{wanted ? "Inget ord matchar sökningen." : filter === "new" ? "Du har börjat öva på alla ord." : "Inga ord här än. Öva med ordkorten så fylls listan på."}</p>
      )}
    </section>
  );
}

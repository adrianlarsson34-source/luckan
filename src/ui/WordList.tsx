import { useMemo, useState } from "react";
import { KNOWN_BOX, type Card, type Deck } from "../core/cards.ts";
import { useStored } from "./store.ts";

const FILTERS = { alla: "Alla", ova: "Övar på", sitter: "Sitter", nya: "Nya" } as const;
type Filter = keyof typeof FILTERS;

/** Every word with its meaning, to look up or read through. */
export function WordList({ cards }: { cards: Card[] }) {
  const [deck] = useStored<Deck>("luckan.words", {});
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("alla");
  const sorted = useMemo(() => [...cards].sort((a, b) => a.word.localeCompare(b.word, "sv")), [cards]);
  const status = (word: string): Filter => (!deck[word] ? "nya" : deck[word].box >= KNOWN_BOX ? "sitter" : "ova");
  const wanted = query.trim().toLocaleLowerCase("sv");
  const shown = sorted.filter(({ word, meaning }) =>
    (filter === "alla" || status(word) === filter) && `${word} ${meaning}`.toLocaleLowerCase("sv").includes(wanted));
  return (
    <section className="page">
      <h1>Ordlista</h1>
      <div className="search">
        <label>
          Sök bland {cards.length} ord
          <input id="word-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <div className="chips" role="group" aria-label="Visa">
          {(Object.keys(FILTERS) as Filter[]).map((id) => (
            <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>{FILTERS[id]}</button>
          ))}
        </div>
      </div>
      {shown.length ? (
        <dl className="glossary wide">
          {shown.map(({ word, meaning }) => (
            <div key={word}><dt>{word}</dt><dd>{meaning}</dd></div>
          ))}
        </dl>
      ) : (
        <p role="status">{wanted ? "Inget ord matchar sökningen." : "Inga ord här än. Öva med ordkorten så fylls listan på."}</p>
      )}
    </section>
  );
}

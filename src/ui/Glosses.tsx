import { bringBack, type Deck } from "../core/memory.ts";
import type { ReadingText } from "../core/reading.ts";
import type { Word } from "../core/words.ts";
import raw from "../data/glosses.json";
import { isDeck, MEMORY_KEY, useStored } from "./store.ts";

/** Words from the word list, with the meaning they have in the text. */
const LAS: Record<string, string[]> = raw.las;
/** English words with their Swedish meaning in the text. */
const ELF = raw.elf as unknown as Record<string, [word: string, meaning: string][]>;

/** Hard words in the texts that were just read. Only shown when every question is answered, since the exam gives no such help. */
export function Glosses({ texts, words }: { texts: ReadingText[]; words: Word[] }) {
  const [deck, setDeck] = useStored<Deck>(MEMORY_KEY, {}, isDeck);
  const swedish = texts.flatMap(({ id }) => LAS[id] ?? []).flatMap((name) => words.find(({ word }) => word === name) ?? []);
  const english = texts.flatMap(({ id }) => ELF[id] ?? []);
  const all = [...swedish.map(({ word, meaning }) => [word, meaning] as const), ...english];
  if (!all.length) return null;
  const fresh = swedish.filter(({ word }) => !deck[word]);
  return (
    <section className="glosses">
      <h2>Svåra ord i texten</h2>
      <dl className="glossary">
        {all.map(([word, meaning], i) => <div key={i}><dt lang={english.length ? "en" : undefined}>{word}</dt><dd>{meaning}</dd></div>)}
      </dl>
      {swedish.length > 0 && (fresh.length > 0
        ? <button type="button" className="quiet" onClick={() => setDeck((before) => fresh.reduce((all, { word }) => bringBack(all, word, Date.now()), before))}>{fresh.length === 1 ? "Repetera ordet" : `Repetera ${fresh.length === swedish.length ? "orden" : `de ${fresh.length} nya orden`}`}</button>
        : <p>{swedish.length === 1 ? "Ordet" : "Orden"} ligger bland dina <a href="#ordkort">repetitioner</a>.</p>)}
    </section>
  );
}

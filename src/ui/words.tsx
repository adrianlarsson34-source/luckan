import { use, useEffect, useRef, useState, type ReactNode } from "react";
import { bringBack, type Deck } from "../core/memory.ts";
import type { MekItem } from "../core/types.ts";
import type { Word } from "../core/words.ts";
import { isDeck, load, MEMORY_KEY, save } from "./store.ts";

let words: Word[] | null | undefined;
let loading: Promise<Word[] | null> | undefined;

/** The word list is a file of its own, since it is larger than the rest of the site. Null if it could not be fetched. */
export const loadWords = () =>
  (loading ??= import("../data/words.json").then(
    (file) => (words = file.default as Word[]),
    () => (words = null),
  ));

/** Renders once the word list is here. Needs a Suspense around it. */
export function WithWords({ children }: { children: (words: Word[]) => ReactNode }) {
  const list = words === undefined ? use(loadWords()) : words;
  return list ? children(list) : <p className="page">Orden kunde inte hämtas. Kontrollera din uppkoppling och ladda om sidan.</p>;
}

/** The hard words in a question that are in the word list too. */
const listed = (item: MekItem, list: readonly Word[]) => item.glossary.map(({ word }) => word).filter((name) => list.some(({ word }) => word === name));

/** Hard words from missed MEK questions go to the word cards. */
export async function repeatWordsFrom(missed: readonly MekItem[]) {
  const list = missed.length ? await loadWords() : null;
  if (!list) return;
  const names = new Set(missed.flatMap((item) => listed(item, list)));
  save(MEMORY_KEY, [...names].reduce((deck, name) => bringBack(deck, name, Date.now()), load<Deck>(MEMORY_KEY, {}, isDeck)));
}

/** Tells where the words went when a question was missed. */
export function Repeated({ item }: { item: MekItem }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let here = true;
    void loadWords().then((list) => here && list && setCount(listed(item, list).length));
    return () => void (here = false);
  }, [item]);
  return count > 0 && <p className="repeated">{count === item.glossary.length ? (count === 1 ? "Ordet" : "Orden") : count === 1 ? "Ett av orden" : "Några av orden"} ligger nu bland dina <a href="#ordkort">repetitioner</a>.</p>;
}

const STEP = 200;

/**
 * Shows a long list a part at a time. More rows are added as the visitor scrolls towards the end.
 * `from` is what the list depends on, so that a new search starts from the top.
 */
export function useParts(total: number, from: string, first = 0) {
  const [state, setState] = useState({ from, limit: STEP + first });
  const limit = state.from === from ? state.limit : STEP;
  const end = useRef<HTMLButtonElement>(null);
  const more = () => setState({ from, limit: limit + STEP });
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => entry!.isIntersecting && more(), { rootMargin: "1200px" });
    if (end.current) observer.observe(end.current);
    return () => observer.disconnect();
  }, [limit, from, total]);
  return { limit, more: total > limit && <button ref={end} type="button" className="quiet" onClick={more}>Visa fler</button> };
}

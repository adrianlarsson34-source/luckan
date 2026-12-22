import { use, useEffect, useRef, useState, type ReactNode } from "react";
import type { Word } from "../core/words.ts";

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

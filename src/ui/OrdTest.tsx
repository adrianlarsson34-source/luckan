import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Rating, review, type Deck } from "../core/memory.ts";
import { wentBack } from "./back.ts";
import { countAnswers } from "./days.ts";
import { newWordRound, pickWords, WORD_LETTERS, type Word, type WordResults, type WordRound } from "../core/words.ts";
import { calm, isOnward, slotOf, useStep } from "./motion.ts";
import { Example } from "./Example.tsx";
import { Score } from "./Score.tsx";
import { BuiltOf } from "./Parts.tsx";
import { play } from "./sound.ts";
import { Synonyms } from "./Synonyms.tsx";
import { Stopwatch } from "./Timer.tsx";
import { isDeck, isWordResults, isWordRound, MEMORY_KEY, useStored, WORD_RESULTS_KEY, WORD_ROUND_KEY } from "./store.ts";

const ROUND = 10;

/** Ten words with five meanings each, as in the word test of the exam. */
export function OrdTest({ words }: { words: Word[] }) {
  const [results, setResults] = useStored<WordResults>(WORD_RESULTS_KEY, {}, isWordResults);
  const [, setDeck] = useStored<Deck>(MEMORY_KEY, {}, isDeck);
  const make = () => newWordRound(pickWords(words, results, ROUND));
  /** The list may have changed since the round was saved. */
  const usable = (saved: WordRound) =>
    isWordRound(saved) && saved.words.length > 0 &&
    saved.words.every((name, i) => saved.options[i]?.includes(words.find(({ word }) => word === name)?.meaning ?? ""));
  const [round, setRound] = useStored<WordRound>(WORD_ROUND_KEY, make, usable);
  const [at, setAt] = useState(() => Math.max(0, round.picks.indexOf(null)));
  const result = useRef<HTMLDivElement>(null);

  const asked = useMemo(() => round.words.map((name) => words.find(({ word }) => word === name)!), [round.words, words]);
  const item = asked[at]!;
  const chosen = round.picks[at] ?? null;
  const right = (i: number) => round.picks[i] === asked[i]!.meaning;
  const complete = round.picks.every((pick) => pick !== null);
  const last = at === asked.length - 1;
  const page = useStep<HTMLElement>(at);
  const onward = useRef<HTMLButtonElement>(null);

  const pick = (meaning: string) => {
    if (chosen !== null) return;
    const correct = meaning === item.meaning;
    play(correct ? "right" : "wrong");
    setRound({ ...round, picks: round.picks.with(at, meaning) });
    countAnswers();
    setResults((before) => ({ ...before, [item.word]: { first: before[item.word]?.first ?? correct, last: correct } }));
    // A missed word goes straight into the repetition.
    if (!correct) setDeck((before) => review(before, item.word, Rating.Again, Date.now()));
    onward.current?.focus({ preventScroll: true });
  };
  // The missed ones first, since only the first words get a place in the pile.
  const pile = useMemo(() => asked.toSorted((a, b) => Number(right(asked.indexOf(a))) - Number(right(asked.indexOf(b)))), [round]);
  const next = () => {
    if (!last) setAt(at + 1);
    else if (complete) result.current?.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "start" });
    else setAt(round.picks.indexOf(null));
  };
  const again = () => {
    setRound(make());
    setAt(0);
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  // Whoever comes back wants a new test, not the one that was finished last time.
  useLayoutEffect(() => {
    if (complete && !wentBack()) again();
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const slot = slotOf(event);
      if (slot >= 0) pick(round.options[at]![slot]!);
      else if (event.key === "ArrowRight" && !last) setAt(at + 1);
      else if (isOnward(event) && chosen !== null) {
        event.preventDefault();
        next();
      } else if (event.key === "ArrowLeft" && at > 0) setAt(at - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <section className="page at-work">
      <h1>Ordtest</h1>
      <div className="desk solo">
        <div className="track" role="group" aria-label="Ord i testet">
          {asked.map(({ word }, i) => {
            const state = round.picks[i] === null ? "" : right(i) ? "right" : "wrong";
            return (
              <button
                key={word}
                type="button"
                className={state}
                aria-current={i === at ? "step" : undefined}
                aria-label={`Ord ${i + 1}, ${{ "": "obesvarat", right: "rätt", wrong: "fel" }[state]}`}
                onClick={() => setAt(i)}
              />
            );
          })}
        </div>
        <article className="paper" key={item.word} ref={page} tabIndex={-1} aria-label={`Ord ${at + 1}`}>
          <header><h2>{at + 1} av {asked.length}</h2><Stopwatch round={round.words.join()} minutes={3} done={complete} /></header>
          <p className={item.word.length > 14 ? "asked long" : "asked"}>{item.word}</p>
          <ol className="options five">
            {round.options[at]!.map((meaning, slot) => {
              const state = chosen === null ? "" : meaning === item.meaning ? " right" : meaning === chosen ? " wrong" : " out";
              return (
                <li key={meaning}>
                  <button type="button" className={`option${state}`} disabled={chosen !== null} aria-pressed={meaning === chosen} onClick={() => pick(meaning)}>
                    <b>{WORD_LETTERS[slot]}</b><span>{meaning}</span>
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="verdict" role="status">
            {chosen !== null && (right(at) ? "Rätt." : <><b>{item.word}</b> betyder {item.meaning}. Ordet ligger nu bland dina repetitioner.</>)}
            {chosen !== null && <Synonyms of={item.synonyms} />}
            {chosen !== null && <BuiltOf word={item.word} />}
            {chosen !== null && item.exam && <span className="from">Kom på provet {item.exam}</span>}
            {chosen !== null && item.example && <Example text={item.example} />}
          </p>
          <footer>
            <button type="button" className="quiet" disabled={at === 0} onClick={() => setAt(at - 1)}>Föregående</button>
            <button type="button" className="main" ref={onward} onClick={next}>{last && complete ? "Se resultatet" : "Nästa"}{chosen !== null && <kbd aria-hidden="true">Enter</kbd>}</button>
          </footer>
        </article>
        {complete && (
          <div ref={result}>
            <Score
              right={asked.filter((_, i) => right(i)).length}
              total={asked.length}
              cards={pile}
              detail={asked.every((_, i) => right(i)) ? "Full pott!" : "Orden du missade kommer tillbaka när du repeterar."}
              again={again}
              againLabel="Nytt ordtest"
            />
          </div>
        )}
      </div>
    </section>
  );
}

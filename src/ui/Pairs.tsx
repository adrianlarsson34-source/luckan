import { useEffect, useRef, useState } from "react";
import { Rating, review, type Deck } from "../core/memory.ts";
import { shuffle } from "../core/random.ts";
import type { Word } from "../core/words.ts";
import raw from "../data/pairs.json";
import { Finale } from "./Finale.tsx";
import { countAnswers } from "./days.ts";
import { Example } from "./Example.tsx";
import { isOnward, slotOf, useStep } from "./motion.ts";
import { MARKS } from "./Question.tsx";
import { play } from "./sound.ts";
import { isDeck, MEMORY_KEY, useStored } from "./store.ts";

interface Side { word: string; meaning: string; example: string }
type Pair = readonly [Side, Side];
const PAIRS = raw as unknown as readonly Pair[];
const ROUND = 10;

/** Ten pairs, each with one of its two sentences. Pairs from the round before are left out. */
const deal = (before: readonly Pair[] = []) =>
  shuffle(PAIRS.filter((pair) => !before.includes(pair))).slice(0, ROUND).map((pair) => ({ pair, right: Math.random() < 0.5 ? 0 : 1 }));

/** Words that are easy to mix up: which of the two fits in the sentence? */
export function Pairs({ words }: { words: Word[] }) {
  const [round, setRound] = useState(() => deal());
  const [picks, setPicks] = useState<number[]>([]);
  const [at, setAt] = useState(0);
  const [, setDeck] = useStored<Deck>(MEMORY_KEY, {}, isDeck);
  const page = useStep<HTMLElement>(at);
  const onward = useRef<HTMLButtonElement>(null);
  const done = at === round.length;
  const chosen = picks[at];
  const right = round.filter((question, i) => picks[i] === question.right).length;

  const pick = (slot: number) => {
    if (done || chosen !== undefined || slot > 1) return;
    const { pair, right: answer } = round[at]!;
    play(slot === answer ? "right" : "wrong");
    setPicks([...picks, slot]);
    countAnswers();
    const { word } = pair[answer]!;
    // A missed word goes straight into the repetition, if it is one of the words to learn.
    if (slot !== answer && words.some((other) => other.word === word)) setDeck((before) => review(before, word, Rating.Again, Date.now()));
    onward.current?.focus({ preventScroll: true });
  };
  const next = () => chosen !== undefined && setAt(at + 1);
  const again = () => {
    setRound(deal(round.map(({ pair }) => pair)));
    setPicks([]);
    setAt(0);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || done) return;
      const slot = slotOf(event);
      if (slot >= 0) pick(slot);
      else if (isOnward(event) && chosen !== undefined) {
        event.preventDefault();
        next();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const question = round[at];
  const [before, form, after] = question ? question.pair[question.right]!.example.split("*") : [];
  return (
    <section className="page at-work">
      <h1>Ordpar</h1>
      {question ? (
        <article className="paper pair" key={at} ref={page} tabIndex={-1} aria-label={`Mening ${at + 1}`}>
          <header><h2>{at + 1} av {round.length}</h2><span>Vilket ord passar?</span></header>
          <p className="passage">
            {before}
            <span className="nowrap"><span className={chosen === undefined ? "gap" : "gap filled"} role={chosen === undefined ? "img" : undefined} aria-label={chosen === undefined ? "lucka" : undefined}>{chosen !== undefined && form}</span>{MARKS.exec(after!)?.[0]}</span>
            {after!.replace(MARKS, "")}
          </p>
          <ol className="options">
            {question.pair.map(({ word, meaning }, slot) => {
              const state = chosen === undefined ? "" : slot === question.right ? " right" : slot === chosen ? " wrong" : " out";
              return (
                <li key={word}>
                  <button type="button" className={`option${state}`} disabled={chosen !== undefined} aria-pressed={slot === chosen} onClick={() => pick(slot)}>
                    <b>{"AB"[slot]}</b><span>{word}{chosen !== undefined && <small>{meaning}</small>}</span>
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="verdict" role="status">
            {chosen !== undefined && <>{chosen === question.right ? "Rätt." : <>Rätt ord är <b>{question.pair[question.right]!.word}</b>.</>} Så används det andra ordet: <Example text={question.pair[1 - question.right]!.example} /></>}
          </p>
          <footer><button type="button" className="main" ref={onward} disabled={chosen === undefined} onClick={next}>{at === round.length - 1 ? "Se resultatet" : "Nästa"}</button></footer>
        </article>
      ) : (
        <>
          <Finale marks={round.map((one, i) => picks[i] === one.right)} note={right === round.length ? "Du höll isär alla." : "Här under är orden du blandade ihop."}>
            <button type="button" className="main" onClick={again}>Tio nya</button><a className="quiet" href="#ord">Tillbaka till ord</a>
          </Finale>
          {right < round.length && (
            <dl className="glossary wide">
              {round.filter((missed, i) => picks[i] !== missed.right).flatMap(({ pair }) => pair).map(({ word, meaning }) => <div key={word}><dt>{word}</dt><dd>{meaning}</dd></div>)}
            </dl>
          )}
        </>
      )}
      {at === 0 && picks.length === 0 && (
        <details className="all-pairs">
          <summary>Läs alla {PAIRS.length} paren</summary>
          <dl className="glossary wide">
            {PAIRS.map(([a, b]) => <div key={a.word}><dt>{a.word}</dt><dd>{a.meaning}</dd><dt>{b.word}</dt><dd>{b.meaning}</dd></div>)}
          </dl>
        </details>
      )}
    </section>
  );
}

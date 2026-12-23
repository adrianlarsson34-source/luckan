import { useEffect, useRef, useState } from "react";
import { ENGLISH, englishRound } from "../core/english.ts";
import type { WordResults } from "../core/words.ts";
import { countAnswers } from "./days.ts";
import { isOnward, slotOf, useStep } from "./motion.ts";
import { play } from "./sound.ts";
import { ENGLISH_KEY, isWordResults, useStored } from "./store.ts";
import { Why } from "./Why.tsx";

/** English words that decide whether a text in ELF can be followed: what does the word mean in the sentence? */
export default function English() {
  const [results, setResults] = useStored<WordResults>(ENGLISH_KEY, {}, isWordResults);
  const [round, setRound] = useState(() => englishRound(results));
  const [picks, setPicks] = useState<string[]>([]);
  const [at, setAt] = useState(0);
  const page = useStep<HTMLElement>(at);
  const onward = useRef<HTMLButtonElement>(null);
  const question = round[at];
  const chosen = picks[at];
  const missed = round.filter(({ word }, i) => picks[i] !== undefined && picks[i] !== word.meaning);
  const known = ENGLISH.filter(({ word }) => results[word]?.last).length;

  const pick = (option: string | undefined) => {
    if (!question || !option || chosen !== undefined) return;
    const { word, meaning } = question.word;
    const right = option === meaning;
    play(right ? "right" : "wrong");
    setPicks([...picks, option]);
    countAnswers();
    setResults((before) => ({ ...before, [word]: { first: before[word]?.first ?? right, last: right } }));
    onward.current?.focus({ preventScroll: true });
  };
  const next = () => chosen !== undefined && setAt(at + 1);
  const again = () => {
    setRound(englishRound(results));
    setPicks([]);
    setAt(0);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || !question) return;
      const slot = slotOf(event);
      if (slot >= 0) pick(question.options[slot]);
      else if (isOnward(event) && chosen !== undefined) {
        event.preventDefault();
        next();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const [before, form, after] = question?.word.example.split("*") ?? [];
  return (
    <section className="page at-work">
      <h1>Engelska ord</h1>
      {question ? (
        <article className="paper pair english" key={`${question.word.word} ${at}`} ref={page} tabIndex={-1} aria-label={`Ord ${at + 1}`}>
          <header><h2>{at + 1} av {round.length}</h2><span>Vad betyder ordet?</span></header>
          <p className="passage" lang="en">{before}<b>{form}</b>{after}</p>
          <ol className="options">
            {question.options.map((option, slot) => {
              const state = chosen === undefined ? "" : option === question.word.meaning ? " right" : option === chosen ? " wrong" : " out";
              return (
                <li key={option}>
                  <button type="button" className={`option${state}`} disabled={chosen !== undefined} aria-pressed={option === chosen} onClick={() => pick(option)}>
                    <b>{"ABCD"[slot]}</b><span>{option}</span>
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="verdict" role="status">
            {chosen !== undefined && <>{chosen === question.word.meaning ? "Rätt." : "Fel svar."} <b lang="en">{question.word.word}</b> betyder {question.word.meaning}.</>}
          </p>
          <footer><button type="button" className="main" ref={onward} disabled={chosen === undefined} onClick={next}>{at === round.length - 1 ? "Se resultatet" : "Nästa"}</button></footer>
        </article>
      ) : (
        <div className="paper pair">
          <h2 className="big">{round.length - missed.length} av {round.length} rätt</h2>
          <p>Du har svarat rätt på {known} av {ENGLISH.length} ord.{missed.length > 0 && " De här missade du. De kommer snart tillbaka:"}</p>
          {missed.length > 0 && (
            <dl className="glossary">
              {missed.map(({ word: { word, meaning } }) => <div key={word}><dt lang="en">{word}</dt><dd>{meaning}</dd></div>)}
            </dl>
          )}
          <div className="go"><button type="button" className="main" onClick={again}>Tio till</button><a className="quiet" href="#elf">Läs en engelsk text</a></div>
        </div>
      )}
      {at === 0 && picks.length === 0 && (
        <>
          <Why title="Varför just de här orden?">Det är ord som hör hemma i engelska artiklar och essäer men sällan används till vardags. Kan du dem går det fortare att läsa texterna i ELF. Vi har valt dem själva, de kommer inte från gamla prov.</Why>
          <details className="all-pairs">
            <summary>Läs alla {ENGLISH.length} orden</summary>
            <dl className="glossary wide">
              {ENGLISH.toSorted((a, b) => a.word.localeCompare(b.word, "en")).map(({ word, meaning }) => <div key={word}><dt lang="en">{word}</dt><dd>{meaning}</dd></div>)}
            </dl>
          </details>
        </>
      )}
    </section>
  );
}

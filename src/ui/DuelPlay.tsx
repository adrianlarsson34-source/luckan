import { useEffect, useMemo, useRef, useState } from "react";
import { answersOf, PART_SECONDS, QUESTIONS, WORDS, type Challenge } from "../core/challenge.ts";
import { type Word, WORD_LETTERS } from "../core/words.ts";
import { Confirm } from "./Confirm.tsx";
import { Leave } from "./Leave.tsx";
import { type Run } from "./duels.ts";
import { slotOf, useKeys, useStep } from "./motion.ts";
import { Question } from "./Question.tsx";
import { play } from "./sound.ts";
import { Countdown } from "./Timer.tsx";

/** Time to see the word land in the gap before the next question. */
const ONWARD = 750;


function WordQuestion({ word, meanings, chosen, pick }: { word: Word; meanings: string[]; chosen: number | null; pick(i: number): void }) {
  return (
    <>
      <p className={word.word.length > 14 ? "asked long" : "asked"}>{word.word}</p>
      <ol className="options five">
        {meanings.map((meaning, i) => (
          <li key={meaning}>
            <button type="button" className={i === chosen ? "option chosen" : "option"} aria-pressed={i === chosen} onClick={() => pick(i)}>
              <b>{WORD_LETTERS[i]}</b><span>{meaning}</span>
            </button>
          </li>
        ))}
      </ol>
    </>
  );
}

/** One part of the game. The questions go by themselves, but the visitor can go back and change an answer. */
export function Play({ run, challenge, answer, next, leave }: {
  run: Run;
  challenge: Omit<Challenge, "players">;
  answer(i: number, pick: number): void;
  /** Ends this part. */
  next(): void;
  leave(): void;
}) {
  const { meanings, orders } = useMemo(() => answersOf(challenge), [challenge]);
  const first = run.part === 0 ? 0 : WORDS;
  const picks = run.picks.slice(first, first + (run.part === 0 ? WORDS : QUESTIONS - WORDS));
  const [at, setAt] = useState(() => Math.max(0, picks.indexOf(null)));
  const [leaving, setLeaving] = useState(false);
  const page = useStep<HTMLElement>(at);
  const done = useRef<HTMLButtonElement>(null);
  const timer = useRef(0);
  const chosen = picks[at] ?? null;
  const all = picks.every((pick) => pick !== null);
  const left = picks.filter((pick) => pick === null).length;

  useEffect(() => () => clearTimeout(timer.current), []);
  const go = (i: number) => {
    clearTimeout(timer.current);
    setAt(i);
  };
  const pick = (option: number) => {
    if (run.part === 0) play("flip");
    answer(first + at, option);
    clearTimeout(timer.current);
    // The next open question after this one, or the first one that was skipped.
    const open = picks.with(at, option).flatMap((value, i) => (value === null ? i : []));
    const to = open.find((i) => i > at) ?? open[0];
    timer.current = window.setTimeout(() => (to === undefined ? done.current?.focus({ preventScroll: true }) : setAt(to)), ONWARD);
  };

  useKeys((event) => {
    if (event.repeat) return;
    const slot = slotOf(event);
    if (run.part === 0 && slot >= 0) pick(slot);
    else if (run.part === 1 && slot >= 0 && slot < 4) pick(orders[at]![slot]!);
    else if (event.key === "ArrowRight" && at < picks.length - 1) go(at + 1);
    else if (event.key === "ArrowLeft" && at > 0) go(at - 1);
  });

  return (
    <div className="desk solo duel-play">
      <Leave><Confirm className="leave" label="Avsluta" sure="Avsluta utan resultat?" onConfirm={leave} /></Leave>
      <div className="duel-bar">
        <h1>{run.part === 0 ? "10 ord" : "10 MEK"}</h1>
        <Countdown until={run.started! + PART_SECONDS[run.part]! * 1000} low={30} onEnd={next} />
        <div className="track" role="group" aria-label="Uppgifter">
          {picks.map((value, i) => (
            <button key={i} type="button" className={value === null ? "" : "given"} aria-current={i === at ? "step" : undefined} aria-label={`Uppgift ${i + 1}, ${value === null ? "obesvarad" : "besvarad"}`} onClick={() => go(i)} />
          ))}
        </div>
      </div>
      <article className="paper" key={`${run.part} ${at}`} ref={page} tabIndex={-1} aria-label={`Uppgift ${at + 1}`}>
        {run.part === 0 ? (
          <WordQuestion word={challenge.words[at]!} meanings={meanings[at]!} chosen={chosen} pick={pick} />
        ) : (
          <Question item={challenge.items[at]!} order={orders[at]!} chosen={chosen} revealed={false} pick={pick} />
        )}
        <footer>
          <button type="button" className="quiet" disabled={at === 0} onClick={() => go(at - 1)}>Föregående</button>
          {all ? (
            <button type="button" className="main" ref={done} onClick={next}>{run.part === 0 ? "Klar med orden" : "Klar, visa resultatet"}</button>
          ) : (
            <button type="button" className="quiet" disabled={left === 1 && chosen === null} onClick={() => go(at < picks.length - 1 ? at + 1 : picks.indexOf(null))}>
              {chosen === null ? "Hoppa över" : "Nästa"}
            </button>
          )}
        </footer>
      </article>
      <p className="duel-leave">
        {leaving ? (
          <>Tävlingen försvinner. <button type="button" className="plain" onClick={() => setLeaving(false)}>Fortsätt spela</button> <button type="button" className="plain" onClick={leave}>Ja, avbryt</button></>
        ) : (
          <button type="button" className="plain" onClick={() => setLeaving(true)}>Avbryt tävlingen</button>
        )}
      </p>
    </div>
  );
}

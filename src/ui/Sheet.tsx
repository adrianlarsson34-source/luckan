import { useEffect, useMemo, useRef } from "react";
import { EXAM_SECONDS, FIRST_QUESTION } from "../core/exam.ts";
import { LETTERS } from "../core/types.ts";
import { glossaryOf } from "../core/words.ts";
import { Leave } from "./Leave.tsx";
import { Confirm } from "./Confirm.tsx";
import { calm, isOnward, slotOf, useStep } from "./motion.ts";
import { Question } from "./Question.tsx";
import { Score } from "./Score.tsx";
import { clock, isComplete, isRevealed, isRight, limit, score, secondsUsed, type Session } from "./session.ts";
import { Countdown, Stopwatch } from "./Timer.tsx";

/** The number of the first question: as on the exam, unless the visitor has put the test together. */
const firstOf = ({ exam }: Session) => (exam ? FIRST_QUESTION : 1);

function AnswerForm({ session, go, pick }: { session: Session; go(i: number): void; pick(i: number, option: number): void }) {
  return (
    <div className="form" role="group" aria-label="Svarsformulär">
      {session.items.map((item, i) => {
        const revealed = isRevealed(session, i);
        return (
          <div key={item.id} className={i === session.current ? "row current" : "row"}>
            <button type="button" className="number" onClick={() => go(i)} aria-label={`Gå till uppgift ${firstOf(session) + i}`}>
              {firstOf(session) + i}
            </button>
            {session.orders[i]!.map((option, slot) => {
              const chosen = session.picks[i] === option;
              const right = revealed && option === item.answer;
              const state = [chosen && "chosen", right && "right", chosen && revealed && !right && "wrong"];
              return (
                <button
                  key={slot}
                  type="button"
                  className={["bubble", ...state].filter(Boolean).join(" ")}
                  aria-label={`Uppgift ${firstOf(session) + i}, svar ${LETTERS[slot]}`}
                  aria-pressed={chosen}
                  disabled={revealed}
                  onClick={() => pick(i, option)}
                >
                  {LETTERS[slot]}
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

function Steps({ session, go }: { session: Session; go(i: number): void }) {
  return (
    <div className="track" role="group" aria-label="Uppgifter i omgången">
      {session.items.map((item, i) => {
        const state = session.picks[i] === null ? "" : isRight(session, i) ? "right" : "wrong";
        const label = { "": "obesvarad", right: "rätt", wrong: "fel" }[state];
        return (
          <button
            key={item.id}
            type="button"
            className={state}
            aria-current={i === session.current ? "step" : undefined}
            aria-label={`Uppgift ${i + 1}, ${label}`}
            onClick={() => go(i)}
          />
        );
      })}
    </div>
  );
}

export function Sheet(props: {
  session: Session;
  go(i: number): void;
  pick(i: number, option: number): void;
  finish(): void;
  /** Stops a test without a result. */
  leave?(): void;
  again(): void;
  againLabel: string;
}) {
  const { session, go, pick, finish, leave, again, againLabel } = props;
  const i = session.current;
  const item = session.items[i]!;
  const chosen = session.picks[i] ?? null;
  const revealed = isRevealed(session, i);
  const complete = isComplete(session);
  const last = i === session.items.length - 1;
  const answered = session.picks.filter((value) => value !== null).length;
  const firstOpen = session.picks.indexOf(null);

  // The missed ones first, since only the first words get a place in the pile.
  const words = useMemo(() => glossaryOf(session.items.toSorted((a, b) => Number(isRight(session, session.items.indexOf(a))) - Number(isRight(session, session.items.indexOf(b))))), [session.items, complete]);
  const result = useRef<HTMLDivElement>(null);
  const page = useStep<HTMLElement>(i);
  const onward = useRef<HTMLButtonElement>(null);
  const open = session.items.length - answered;
  const handIn = {
    needed: open > 0,
    question: `${open} ${open === 1 ? "uppgift" : "uppgifter"} saknar svar.`,
    sure: "Lämna in ändå",
    onConfirm: finish,
  };
  // The options are locked once answered, so the keyboard moves on to the next step.
  const answeredHere = useRef(revealed);
  const shown = useRef(i);
  useEffect(() => {
    if (shown.current === i && revealed && !answeredHere.current && session.mode === "practice") onward.current?.focus({ preventScroll: true });
    shown.current = i;
    answeredHere.current = revealed;
  }, [i, revealed, session.mode]);
  const showResult = () => result.current?.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "start" });

  const next = () => {
    if (!last) go(i + 1);
    else if (session.mode === "practice" && firstOpen >= 0) go(firstOpen);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if ((event.target as HTMLElement).closest("input, select, textarea")) return;
      const option = session.orders[i]![slotOf(event)];
      if (option !== undefined) {
        if (!revealed) pick(i, option);
      }
      else if (event.key === "ArrowRight") next();
      else if (isOnward(event) && chosen !== null && !last) {
        event.preventDefault();
        next();
      }
      else if (event.key === "ArrowLeft" && i > 0) go(i - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const practice = session.mode === "practice";
  return (
    <div className={practice ? "desk solo" : "desk"}>
      {!practice && !complete && <Leave><Confirm className="leave" label="Avsluta" sure="Avsluta utan resultat?" onConfirm={() => leave?.()} /></Leave>}
      {!practice && complete && (
        <Score
          right={score(session)}
          total={session.items.length}
          cards={words}
          detail={`${secondsUsed(session) >= limit(session) ? "Tiden tog slut, så passet lämnades in." : `Du använde ${clock(secondsUsed(session))}${limit(session) < Infinity ? ` av ${clock(limit(session))}` : ""}.`} Välj en uppgift nedan för att läsa förklaringen.`}
          missed={session.items.some((_, at) => session.picks[at] !== null && !isRight(session, at))}
          again={again}
          againLabel={againLabel}
        />
      )}
      {practice && <Steps session={session} go={go} />}
      <article className="paper" key={item.id} ref={page} tabIndex={-1} aria-label={`Uppgift ${practice ? i + 1 : firstOf(session) + i}`}>
        <header>
          <h2>{practice ? `${i + 1} av ${session.items.length}` : `Uppgift ${firstOf(session) + i}`}</h2>
          <span>{item.topic}</span>
          {practice && <Stopwatch round={`mek ${session.startedAt}`} minutes={Math.ceil((session.items.length * EXAM_SECONDS) / 600)} done={complete} />}
        </header>
        <Question item={item} order={session.orders[i]!} chosen={chosen} revealed={revealed} pick={(option) => pick(i, option)} />
        <footer>
          <button type="button" className="quiet" disabled={i === 0} onClick={() => go(i - 1)}>
            Föregående
          </button>
          {session.mode === "exam" && !complete && last ? (
            <span className="hand-in"><Confirm className="main" label="Lämna in" {...handIn} /></span>
          ) : complete && last ? (
            <button type="button" className="main" ref={onward} onClick={practice ? showResult : again}>
              {practice ? "Se resultatet" : againLabel}
            </button>
          ) : (
            <button type="button" className="main" ref={onward} disabled={last && !(firstOpen >= 0 && firstOpen !== i)} onClick={next}>
              Nästa{chosen !== null && <kbd aria-hidden="true">Enter</kbd>}
            </button>
          )}
        </footer>
      </article>

      {!practice && <aside className={complete ? "card" : "card running"}>
        <header>
          <h2>{session.title}</h2>
          {session.mode === "exam" && !complete && limit(session) < Infinity && <Countdown until={session.startedAt + limit(session) * 1000} low={60} onEnd={finish} />}
        </header>
        <AnswerForm session={session} go={go} pick={pick} />
        {!complete && (
          <div className="result">
            <p>
              {answered} av {session.items.length} besvarade
            </p>
            <Confirm className="quiet" label="Lämna in nu" {...handIn} />
            <Confirm className="plain" label="Avbryt passet" sure="Ja, avbryt utan resultat" onConfirm={() => leave?.()} />
          </div>
        )}
      </aside>}

      {practice && complete && (
        <div ref={result}>
          <Score
            right={score(session)}
            total={session.items.length}
            cards={words}
            detail={score(session) === session.items.length ? "Full pott!" : "Välj ett streck ovanför uppgiften för att läsa förklaringen igen."}
            missed={session.items.some((_, at) => !isRight(session, at))}
            again={again}
            againLabel={againLabel}
          />
        </div>
      )}
    </div>
  );
}

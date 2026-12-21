import { Fragment, useEffect, useState } from "react";
import { FIRST_QUESTION } from "../core/exam.ts";
import { GAP, LETTERS, type MekItem } from "../core/types.ts";
import { clock, isComplete, isRevealed, isRight, score, secondsLeft, secondsUsed, type Session } from "./session.ts";

function Passage({ item, pick, revealed }: { item: MekItem; pick: number | null; revealed: boolean }) {
  const shown = revealed ? item.answer : pick;
  const parts = item.text.split(GAP);
  return (
    <p className="passage">
      {parts.map((part, i) => (
        <Fragment key={i}>
          {part}
          {i < parts.length - 1 &&
            (shown === null ? (
              <span className="gap" role="img" aria-label="lucka" />
            ) : (
              <span className={revealed ? "gap filled right" : "gap filled"}>{item.options[shown]!.words[i]}</span>
            ))}
        </Fragment>
      ))}
    </p>
  );
}

function AnswerForm({ session, go, pick }: { session: Session; go(i: number): void; pick(i: number, option: number): void }) {
  return (
    <div className="form" role="group" aria-label="Svarsformulär">
      {session.items.map((item, i) => {
        const revealed = isRevealed(session, i);
        return (
          <div key={item.id} className={i === session.current ? "row current" : "row"}>
            <button type="button" className="number" onClick={() => go(i)} aria-label={`Gå till uppgift ${FIRST_QUESTION + i}`}>
              {FIRST_QUESTION + i}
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
                  aria-label={`Uppgift ${FIRST_QUESTION + i}, svar ${LETTERS[slot]}`}
                  aria-pressed={chosen}
                  disabled={revealed}
                  onClick={() => (i === session.current ? pick(i, option) : go(i))}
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

function Countdown({ session, onEnd }: { session: Session; onEnd(): void }) {
  const [now, setNow] = useState(Date.now);
  const left = secondsLeft(session, now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (left === 0) onEnd();
  }, [left, onEnd]);
  return (
    <strong className={left < 60 ? "clock low" : "clock"} role="timer">
      {clock(left)}
    </strong>
  );
}

export function Sheet(props: {
  session: Session;
  go(i: number): void;
  pick(i: number, option: number): void;
  finish(): void;
  again(): void;
  againLabel: string;
}) {
  const { session, go, pick, finish, again, againLabel } = props;
  const i = session.current;
  const item = session.items[i]!;
  const chosen = session.picks[i] ?? null;
  const revealed = isRevealed(session, i);
  const complete = isComplete(session);
  const last = i === session.items.length - 1;
  const answered = session.picks.filter((value) => value !== null).length;
  const firstOpen = session.picks.indexOf(null);

  const next = () => {
    if (!last) go(i + 1);
    else if (session.mode === "practice" && firstOpen >= 0) go(firstOpen);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if ((event.target as HTMLElement).closest("input, select, textarea")) return;
      const slot = "abcd".indexOf(event.key.toLowerCase());
      if (event.key.length === 1 && slot >= 0 && !revealed) pick(i, session.orders[i]![slot]!);
      else if (event.key === "ArrowRight") next();
      else if (event.key === "ArrowLeft" && i > 0) go(i - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const practice = session.mode === "practice";
  return (
    <div className={practice ? "desk solo" : "desk"}>
      {practice && complete && (
        <div className="score" role="status">
          <strong>
            {score(session)} av {session.items.length} rätt
          </strong>
          <p>{score(session) === session.items.length ? "Full pott!" : "Klicka på ett streck för att läsa förklaringen igen."}</p>
          <button type="button" className="main" onClick={again}>
            {againLabel}
          </button>
        </div>
      )}
      {practice && <Steps session={session} go={go} />}
      <article className="paper">
        <header>
          <h2>{practice ? `${i + 1} av ${session.items.length}` : `Uppgift ${FIRST_QUESTION + i}`}</h2>
          <span>{item.topic}</span>
        </header>
        <Passage item={item} pick={chosen} revealed={revealed} />
        <ol className="options" key={item.id}>
          {session.orders[i]!.map((option, slot) => {
            const right = option === item.answer;
            const state = revealed ? (right ? " right" : option === chosen ? " wrong" : "") : option === chosen ? " chosen" : "";
            return (
              <li key={option}>
                <button type="button" className={`option${state}`} disabled={revealed} aria-pressed={option === chosen} onClick={() => pick(i, option)}>
                  <b>{LETTERS[slot]}</b>
                  <span>{item.options[option]!.words.join(" – ")}</span>
                </button>
                {revealed && <p className="why">{item.options[option]!.why}</p>}
              </li>
            );
          })}
        </ol>
        {revealed && item.glossary.length > 0 && (
          <dl className="glossary">
            {item.glossary.map((entry) => (
              <div key={entry.word}>
                <dt>{entry.word}</dt>
                <dd>{entry.meaning}</dd>
              </div>
            ))}
          </dl>
        )}
        <p className="verdict" role="status">
          {revealed && (chosen === null ? "Obesvarad." : isRight(session, i) ? "Rätt svar." : "Fel svar.")}
        </p>
        <footer>
          <button type="button" className="quiet" disabled={i === 0} onClick={() => go(i - 1)}>
            Föregående
          </button>
          {session.mode === "exam" && !complete && last ? (
            <button type="button" className="main" onClick={finish}>
              Lämna in
            </button>
          ) : complete && last ? (
            <button type="button" className="main" onClick={again}>
              {againLabel}
            </button>
          ) : (
            <button type="button" className="main" disabled={last && !(firstOpen >= 0 && firstOpen !== i)} onClick={next}>
              Nästa
            </button>
          )}
        </footer>
      </article>

      {!practice && <aside className="card">
        <header>
          <h2>{session.title}</h2>
          {session.mode === "exam" && !complete && <Countdown session={session} onEnd={finish} />}
        </header>
        <AnswerForm session={session} go={go} pick={pick} />
        {complete ? (
          <div className="result">
            <strong>
              {score(session)} av {session.items.length}
            </strong>
            <p>
              rätt{session.mode === "exam" && ` på ${clock(secondsUsed(session))}`}. Välj ett nummer för att läsa förklaringen.
            </p>
            <button type="button" className="quiet" onClick={again}>
              {againLabel}
            </button>
          </div>
        ) : (
          <div className="result">
            <p>
              {answered} av {session.items.length} besvarade
            </p>
            {session.mode === "exam" && (
              <button type="button" className="quiet" onClick={finish}>
                Lämna in nu
              </button>
            )}
          </div>
        )}
      </aside>}
    </div>
  );
}

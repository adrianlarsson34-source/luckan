import { Fragment, useLayoutEffect, useRef } from "react";
import { GAP, LETTERS, type MekItem } from "../core/types.ts";
import { calm } from "./motion.ts";
import { play } from "./sound.ts";
import { Repeated } from "./words.tsx";

/** A full stop or comma after a gap must not end up alone on the next line. */
export const MARKS = /^[.,;:!?)”]+/;

export function Passage({ item, pick, revealed }: { item: MekItem; pick: number | null; revealed: boolean }) {
  const shown = revealed ? item.answer : pick;
  const parts = item.text.split(GAP);
  return (
    <p className={item.text.length > 260 ? "passage long" : "passage"}>
      {parts.map((part, i) => (
        <Fragment key={i}>
          {i ? part.replace(MARKS, "") : part}
          {i < parts.length - 1 && (
            <span className="nowrap">
              {shown === null ? (
                <span className="gap" role="img" aria-label="lucka" />
              ) : (
                <span className={revealed ? "gap filled right" : "gap filled"}>{item.options[shown]!.words[i]}</span>
              )}
              {MARKS.exec(parts[i + 1]!)?.[0]}
            </span>
          )}
        </Fragment>
      ))}
    </p>
  );
}

/** A passage with its options. The chosen words fly from the option into the gaps. */
export function Question({ item, order, chosen, revealed, pick }: {
  item: MekItem;
  order: number[];
  chosen: number | null;
  revealed: boolean;
  pick(option: number): void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const before = useRef(chosen);

  useLayoutEffect(() => {
    if (before.current === chosen || chosen === null) return;
    before.current = chosen;
    play(!revealed ? "flip" : chosen === item.answer ? "right" : "wrong");
    if (calm()) return;
    const shown = revealed ? item.answer : chosen;
    const from = root.current!.querySelector(`[data-option="${shown}"] span`)!.getBoundingClientRect();
    root.current!.querySelectorAll(".gap.filled").forEach((gap, i) => {
      const to = gap.getBoundingClientRect();
      gap.animate(
        [{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) rotate(-4deg)` }, { transform: "none" }],
        { duration: 520, delay: i * 70, easing: "cubic-bezier(0.25, 1.3, 0.45, 1)", fill: "backwards" },
      );
    });
  }, [chosen, revealed, item]);

  return (
    <div className="question" ref={root}>
      <Passage item={item} pick={chosen} revealed={revealed} />
      <ol className="options">
        {order.map((option, slot) => {
          const right = option === item.answer;
          const state = revealed ? (right ? " right" : option === chosen ? " wrong" : " out") : option === chosen ? " chosen" : "";
          return (
            <li key={option}>
              <button
                type="button"
                className={`option${state}`}
                data-option={option}
                disabled={revealed}
                aria-pressed={option === chosen}
                onClick={() => pick(option)}
              >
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
      {revealed && chosen !== null && chosen !== item.answer && <Repeated item={item} />}
      <p className="sr" role="status">
        {revealed && (chosen === null ? "Obesvarad." : chosen === item.answer ? "Rätt svar." : "Fel svar.")}
      </p>
    </div>
  );
}

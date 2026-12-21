import { useState } from "react";
import { decimal, estimate, MEK_QUESTIONS, scaled, VERBAL, type Estimate } from "../core/scale.ts";

export const range = ({ low, high }: Estimate) => (low === high ? decimal(low) : `${decimal(low)}–${decimal(high)}`);

/** Turns a number of correct answers into a scaled score with the latest official table. */
export function Scale() {
  const [whole, setWhole] = useState(false);
  const [right, setRight] = useState(14);
  const total = whole ? VERBAL.questions : MEK_QUESTIONS;
  const guess = estimate(right, total);
  const score = whole ? scaled(right) : guess.score;
  const change = (next: boolean) => {
    if (next === whole) return;
    setWhole(next);
    setRight(Math.round((right / total) * (next ? VERBAL.questions : MEK_QUESTIONS)));
  };
  return (
    <div className="scale">
      <div>
        <h2>Räkna ut normerad poäng</h2>
        <div className="chips" role="group" aria-label="Vad vill du räkna på?">
          <button type="button" aria-pressed={!whole} onClick={() => change(false)}>Bara MEK</button>
          <button type="button" aria-pressed={whole} onClick={() => change(true)}>Hela verbala delen</button>
        </div>
        <label>
          <span>Antal rätt: <b>{right} av {total}</b></span>
          <input type="range" id="scale-right" min={0} max={total} value={right} onChange={(event) => setRight(Number(event.target.value))} />
        </label>
      </div>
      <p className="points" role="status">
        <strong>{!whole && <small>ca </small>}{decimal(score)}</strong>
        <span>{whole ? "normerad poäng" : `om hela verbala delen gick lika bra. Räkna med ett spann på ${range(guess)}.`}</span>
      </p>
      <div className="stairs" aria-hidden="true">
        {VERBAL.from.map((lowest, step) => (
          <i key={lowest} className={step === Math.round(score * 10) ? "on" : step < score * 10 ? "under" : ""} style={{ height: `${12 + (step / 20) * 88}%` }} />
        ))}
      </div>
      <p className="source">
        Räknat med den <a href="https://www.studera.nu/hogskoleprov/resultat/resultat/senaste/">officiella tabellen</a> från {VERBAL.name}, då medelvärdet på verbala delen var {VERBAL.mean.toLocaleString("sv-SE")}. MEK har ingen egen tabell, så den poängen är en uppskattning.
      </p>
    </div>
  );
}

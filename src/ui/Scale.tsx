import { useState } from "react";
import { QUANT_KINDS, VERBAL_KINDS, type Kind } from "../core/history.ts";
import { decimal, QUANTITATIVE, QUESTIONS, scaled, VERBAL, type Estimate } from "../core/scale.ts";
import { KIND } from "./kinds.ts";

export const range = ({ low, high }: Estimate) => (low === high ? decimal(low) : `${decimal(low)}–${decimal(high)}`);

/** The range as a sentence of its own. Nothing when both ends round to the same number, since that is no range. */
export const rangeText = (guess: Estimate, more = "") => (guess.low === guess.high ? "" : ` Spannet är ${range(guess)}${more}.`);

/** Turns a number of correct answers on one half of the exam into a scaled score with the latest official table. */
export function Scale({ quant = false }: { quant?: boolean }) {
  const [right, setRight] = useState<Record<Kind, number>>({ ord: 14, las: 12, mek: 14, elf: 12, xyz: 14, kva: 12, nog: 7, dtk: 15 });
  const kinds = quant ? QUANT_KINDS : VERBAL_KINDS;
  const norm = quant ? QUANTITATIVE : VERBAL;
  const sum = kinds.reduce((total, kind) => total + right[kind], 0);
  const score = scaled(sum, norm);
  return (
    <div className="scale">
      <div>
        <h2>Räkna ut normerad poäng</h2>
        <p>Fyll i hur många rätt du hade på varje delprov.</p>
        {kinds.map((id) => (
          <label key={id}>
            <span>{KIND[id].name}: <b>{right[id]} av {QUESTIONS[id]}</b></span>
            <input type="range" id={`scale-${id}`} min={0} max={QUESTIONS[id]} value={right[id]} onChange={(event) => setRight({ ...right, [id]: Number(event.target.value) })} />
          </label>
        ))}
      </div>
      <p className="points" role="status">
        <strong>{decimal(score)}</strong>
        <span>normerad poäng för {sum} rätt av {norm.questions}</span>
      </p>
      <div className="stairs" aria-hidden="true">
        {norm.from.map((lowest, step) => (
          <i key={lowest} className={step === Math.round(score * 10) ? "on" : step < score * 10 ? "under" : ""} style={{ height: `${12 + (step / 20) * 88}%` }} />
        ))}
      </div>
      <p className="source">
        Räknat med den <a href="https://www.studera.nu/hogskoleprov/resultat/resultat/senaste/">officiella tabellen</a> från {norm.name}{!quant && `, då medelvärdet på verbala delen var ${VERBAL.mean.toLocaleString("sv-SE")}`}.
      </p>
    </div>
  );
}

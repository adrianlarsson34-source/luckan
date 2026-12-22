import { useState } from "react";
import { decimal, estimate, PART_QUESTIONS, scaled, VERBAL, type Estimate } from "../core/scale.ts";

export type Part = "hela" | "ord" | "las" | "mek" | "elf";
export const range = ({ low, high }: Estimate) => (low === high ? decimal(low) : `${decimal(low)}–${decimal(high)}`);

const SUBTESTS = [
  { id: "ord", name: "Ord" },
  { id: "las", name: "Läs" },
  { id: "mek", name: "MEK" },
  { id: "elf", name: "ELF" },
] as const;

/** Turns a number of correct answers into a scaled score with the latest official table. */
export function Scale({ part }: { part: Part }) {
  const [right, setRight] = useState({ ord: 14, las: 12, mek: 14, elf: 12 });
  const whole = part === "hela";
  const sliders = SUBTESTS.filter(({ id }) => whole || id === part);
  const sum = sliders.reduce((total, { id }) => total + right[id], 0);
  const guess = estimate(sum, sliders.length * PART_QUESTIONS);
  const score = whole ? scaled(sum) : guess.score;
  return (
    <div className="scale">
      <div>
        <h2>Räkna ut normerad poäng</h2>
        <p>{whole ? "Fyll i hur många rätt du hade på varje delprov." : `Dra i reglaget för antal rätt på ${sliders[0]!.name === "Ord" ? "ord" : sliders[0]!.name}.`}</p>
        {sliders.map(({ id, name }) => (
          <label key={id}>
            <span>{name}: <b>{right[id]} av {PART_QUESTIONS}</b></span>
            <input type="range" id={`scale-${id}`} min={0} max={PART_QUESTIONS} value={right[id]} onChange={(event) => setRight({ ...right, [id]: Number(event.target.value) })} />
          </label>
        ))}
      </div>
      <p className="points" role="status">
        <strong>{!whole && <small>ca </small>}{decimal(score)}</strong>
        <span>{whole ? `normerad poäng för ${sum} rätt av ${VERBAL.questions}` : `om hela verbala delen gick lika bra. Räkna med ett spann på ${range(guess)}.`}</span>
      </p>
      <div className="stairs" aria-hidden="true">
        {VERBAL.from.map((lowest, step) => (
          <i key={lowest} className={step === Math.round(score * 10) ? "on" : step < score * 10 ? "under" : ""} style={{ height: `${12 + (step / 20) * 88}%` }} />
        ))}
      </div>
      <p className="source">
        Räknat med den <a href="https://www.studera.nu/hogskoleprov/resultat/resultat/senaste/">officiella tabellen</a> från {VERBAL.name}, då medelvärdet på verbala delen var {VERBAL.mean.toLocaleString("sv-SE")}.{!whole && " Enskilda delprov har ingen egen tabell, så den poängen är en uppskattning."}
      </p>
    </div>
  );
}

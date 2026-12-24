import { useId, useState } from "react";
import { dayText, normed, type OldExam } from "../core/provpass.ts";
import { decimal } from "../core/scale.ts";

const MOST = 80;
/** A whole number from 0 to 80, or null while the field is empty or wrong. */
const read = (text: string) => (/^\d{1,2}$/.test(text.trim()) && Number(text) <= MOST ? Number(text) : null);

/** Turns the number of right answers on an old exam into its score, with the official table of that exam. */
export function Calculator({ exams }: { exams: readonly OldExam[] }) {
  const [day, setDay] = useState(exams[0]!.day);
  const [right, setRight] = useState({ verbal: "", kvant: "" });
  const id = useId();
  const exam = exams.find((one) => one.day === day)!;
  const [verbal, kvant] = (["verbal", "kvant"] as const).map((kind) => {
    const count = read(right[kind]);
    return count === null ? null : normed(exam[kind], count, MOST);
  }) as [number | null, number | null];
  const wrong = Object.values(right).some((text) => text.trim() && read(text) === null);
  return (
    <section className="calculator">
      <h2 className="ready">Räkna ut din poäng</h2>
      <p>Har du rättat ett prov på egen hand? Välj provet och skriv hur många rätt du fick på varje halva.</p>
      <div className="calculator-in">
        <label htmlFor={`${id}d`}>Prov
          <select id={`${id}d`} value={day} onChange={(event) => setDay(event.target.value)}>
            {exams.map((one) => <option key={one.day} value={one.day}>{dayText(one.day).term}, {dayText(one.day).date}</option>)}
          </select>
        </label>
        {([["verbal", "Verbala rätt av 80"], ["kvant", "Kvantitativa rätt av 80"]] as const).map(([kind, name]) => (
          <label key={kind} htmlFor={id + kind}>{name}
            <input id={id + kind} inputMode="numeric" autoComplete="off" maxLength={2} value={right[kind]} onChange={(event) => setRight({ ...right, [kind]: event.target.value })} />
          </label>
        ))}
      </div>
      <p role="status">
        {wrong ? "Skriv ett tal från 0 till 80." : (
          <>
            {verbal !== null && <>Verbalt: <b>{decimal(verbal)}</b>. </>}
            {kvant !== null && <>Kvantitativt: <b>{decimal(kvant)}</b>. </>}
            {verbal !== null && kvant !== null && <>Hela provet: <b>{((verbal + kvant) / 2).toFixed(2).replace(".", ",")}</b>.</>}
          </>
        )}
      </p>
      <p className="fine">Varje prov har en egen officiell tabell, så resultatet gäller bara det prov du har valt.</p>
    </section>
  );
}

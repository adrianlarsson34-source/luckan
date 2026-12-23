import { useState, type ReactNode } from "react";
import { QUANT_PARTS } from "./Menu.tsx";
import { CONTACT } from "./share.ts";
import { play } from "./sound.ts";

interface Task { ask: ReactNode; options: readonly string[]; answer: number; why: string }
interface Part { count: number; minutes: number; about: string; task: Task }

const VISITORS = [["mån", 120], ["tis", 150], ["ons", 90], ["tor", 180], ["fre", 60]] as const;
const MOST = 180;

/** One example of each part, written by us. The numbers of questions and minutes are for one test of the exam. */
const PARTS: Record<string, Part> = {
  xyz: {
    count: 12, minutes: 12, about: "Räkning, algebra, geometri, funktioner och statistik. Fyra svarsförslag.",
    task: {
      ask: "Om 3x + 5 = 20, vad är då 6x − 1?", options: ["14", "24", "29", "30"], answer: 2,
      why: "3x + 5 = 20 ger 3x = 15. Då är 6x dubbelt så mycket, alltså 30, och 30 − 1 = 29. Du behöver aldrig räkna ut x.",
    },
  },
  kva: {
    count: 10, minutes: 10, about: "Två storheter ska jämföras. Svarsförslagen är alltid desamma.",
    task: {
      ask: <><b>Kvantitet I:</b> 25 % av 84<br /><b>Kvantitet II:</b> 84 % av 25</>,
      options: ["I är större än II", "II är större än I", "I är lika med II", "Informationen är otillräcklig"], answer: 2,
      why: "Båda är 25 · 84 / 100 = 21. Procent går alltid att byta plats på, och 25 % av 84 är lättast att räkna: en fjärdedel av 84.",
    },
  },
  nog: {
    count: 6, minutes: 10, about: "Du får en fråga och två påståenden. Räcker de för att svara? Själva svaret behöver du inte räkna ut.",
    task: {
      ask: <>Hur gammal är Alva?<br /><b>(1)</b> Alva är dubbelt så gammal som Bo.<br /><b>(2)</b> Alva och Bo är tillsammans 36 år.<br />Tillräcklig information för lösningen erhålls</>,
      options: ["i (1) men ej i (2)", "i (2) men ej i (1)", "i (1) tillsammans med (2)", "i (1) och (2) var för sig", "ej genom de båda påståendena"], answer: 2,
      why: "Med bara (1) eller bara (2) finns många möjliga åldrar. Tillsammans ger de att Bo är en tredjedel av 36, alltså 12, och att Alva är 24.",
    },
  },
  dtk: {
    count: 12, minutes: 23, about: "Du läser av diagram, tabeller och kartor och räknar på det du ser.",
    task: {
      ask: (
        <>
          <span className="small-chart" role="img" aria-label={`Besökare per dag: ${VISITORS.map(([day, count]) => `${day} ${count}`).join(", ")}`}>
            {VISITORS.map(([day, count]) => <span key={day}><small>{count}</small><i style={{ height: `${(100 * count) / MOST}px` }} /><small>{day}</small></span>)}
          </span>
          Diagrammet visar antalet besökare på ett påhittat bibliotek under en vecka. Hur stor andel av besökarna kom på torsdagen?
        </>
      ),
      options: ["18 %", "25 %", "30 %", "36 %"], answer: 2,
      why: "Tillsammans är det 120 + 150 + 90 + 180 + 60 = 600 besökare. 180 av 600 är 30 av 100, alltså 30 %.",
    },
  },
};

function Example({ task: { ask, options, answer, why } }: { task: Task }) {
  const [picked, setPicked] = useState<number | null>(null);
  return (
    <div className="quant-task">
      <p className="ask-line">{ask}</p>
      <ul className="options">
        {options.map((option, i) => (
          <li key={option}>
            <button
              type="button" disabled={picked !== null}
              className={`option${picked === null ? "" : i === answer ? " right" : i === picked ? " wrong" : " out"}`}
              onClick={() => { setPicked(i); play(i === answer ? "right" : "wrong"); }}
            ><b>{"ABCDE"[i]}</b>{option}</button>
          </li>
        ))}
      </ul>
      <p className="because-line" role="status">{picked === null ? "Räkna gärna på papper. På provet får du inte ha miniräknare." : <><b>{picked === answer ? "Rätt." : `Rätt svar är ${"ABCDE"[answer]}.`}</b> {why}</>}</p>
    </div>
  );
}

/** The start of the quantitative part. So far it has one example of each kind, and says so. */
export function Quant() {
  return (
    <section className="page quant">
      <h1>Kvantitativa delen</h1>
      <p className="lead">Här bygger vi övningar i matematik, jämförelser, resonemang och diagram. Än så länge finns en exempeluppgift per delprov. Fler kommer efter hand.</p>
      {QUANT_PARTS.map(({ id, title, text }) => {
        const { count, minutes, about, task } = PARTS[id]!;
        return (
          <section key={id} id={id} className="quant-part">
            <div>
              <h2>{title}</h2>
              <p><b>{text}</b></p>
              <p>{about}</p>
              <p className="fine">{count} uppgifter på ungefär {minutes} minuter i varje provpass.</p>
            </div>
            <Example task={task} />
          </section>
        );
      })}
      <section className="quant-more">
        <h2>Vill du öva mer redan nu?</h2>
        <p>Gör den kvantitativa delen av <a href="#provpass">gamla högskoleprov</a>. Du får svarshäfte, klocka och normerad poäng. Säg gärna vad du vill ha här: <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>
      </section>
    </section>
  );
}

import type { QuantItem } from "../core/quant.ts";
import { Figure } from "./Figure.tsx";
import { Maths } from "./Math.tsx";

const LABELS = { kva: ["Kvantitet I:", "Kvantitet II:"], nog: ["(1)", "(2)"] } as const;

/** The task itself: what is given, a figure, the question, and what is to be compared or judged. */
export function Given({ item: { part, text, ask, one, two, figure } }: { item: QuantItem }) {
  const labels = part === "kva" || part === "nog" ? LABELS[part] : null;
  return (
    <div className="posed">
      {text?.split("\n").map((line, i) => <p key={i}><Maths>{line}</Maths></p>)}
      {figure && <Figure of={figure} />}
      {ask && <p><b><Maths>{ask}</Maths></b></p>}
      {labels && [one!, two!].map((line, i) => <p key={i} className="pair-line"><b>{labels[i]}</b> <span><Maths>{line}</Maths></span></p>)}
      {part === "nog" && <p>Tillräcklig information för lösningen erhålls</p>}
    </div>
  );
}

/** How the task is solved, one step at a time. */
export function Solution({ item: { why, tip }, answer }: { item: QuantItem; answer: number }) {
  return (
    <section className="solution">
      <h3>Rätt svar är {"ABCDE"[answer]}</h3>
      {why.length > 1 ? <ol className={why[0]!.startsWith("(") ? "unnumbered" : undefined}>{why.map((step) => <li key={step}><Maths>{step}</Maths></li>)}</ol> : <p><Maths>{why[0]!}</Maths></p>}
      {tip && <p className="quick-way"><b>Tips:</b> <Maths>{tip}</Maths></p>}
    </section>
  );
}

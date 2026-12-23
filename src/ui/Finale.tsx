import type { ReactNode } from "react";

/** How a round went: the number, a bead for every question and what to do next. */
export function Finale({ marks, note, children }: { /** Whether each question was right. */ marks: boolean[]; note?: ReactNode; /** The buttons. */ children: ReactNode }) {
  return (
    <section className="finale" aria-label="Resultat">
      <div>
        <h2 role="status">{marks.filter(Boolean).length} av {marks.length} rätt</h2>
        {note && <p>{note}</p>}
        <div className="go">{children}</div>
      </div>
      <p className="marks" aria-hidden="true">{marks.map((right, i) => <i key={i} className={right ? "hit" : undefined} />)}</p>
    </section>
  );
}

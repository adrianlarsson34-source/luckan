import { useMemo, useState } from "react";
import { decimal, estimate, VERBAL } from "../core/scale.ts";
import type { Card } from "../core/words.ts";
import { Offer } from "./Offer.tsx";
import { range } from "./Scale.tsx";
import { WordPile } from "./WordPile.tsx";

/** The result of a round, with the words from it in a pile. */
export function Score({ right, total, cards: all, detail, missed, again, againLabel }: {
  right: number;
  total: number;
  cards: Card[];
  detail: string;
  /** Whether words from missed questions now wait among the repetitions. */
  missed?: boolean;
  again(): void;
  againLabel: string;
}) {
  const cards = useMemo(() => all.slice(0, innerWidth < 640 ? 7 : 12), [all]);
  const [open, setOpen] = useState<number | null>(null);
  const guess = estimate(right, total);
  const card = open === null ? null : cards[open]!;
  return (
    <>
    <section className="score" aria-label="Resultat">
      <strong role="status">
        {right} av {total} rätt
      </strong>
      {total >= 10 && (
        <p className="worth">
          <b>ca {decimal(guess.score)}</b>
          <span>i uppskattad normerad poäng, om hela verbala delen gick lika bra ({guess.low !== guess.high && `spann ${range(guess)}, `}tabellen från {VERBAL.name}). <a href="#sa-funkar/poang">Så räknas den</a></span>
        </p>
      )}
      <p>{detail}</p>
      {missed && <p>Ord från uppgifterna du missade ligger nu bland dina repetitioner. De kommer tillbaka tills de sitter.</p>}
      <div className="go">
        <button type="button" className="main sun" onClick={again}>{againLabel}</button>
        {missed && <a className="quiet" href="#ordkort">Repetera orden</a>}
      </div>
      <p className="meaning" aria-live="polite">
        {card ? <><b>{card.word}</b> {card.meaning}</> : "Orden från omgången. Tryck på ett för att se vad det betyder."}
      </p>
      <WordPile tiles={cards} label="Ord från omgången" pressed={open} onPick={setOpen} />
    </section>
    <Offer />
    </>
  );
}

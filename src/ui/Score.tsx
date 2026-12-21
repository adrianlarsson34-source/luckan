import { useMemo, useState } from "react";
import { allCards } from "../core/cards.ts";
import { decimal, estimate, VERBAL } from "../core/scale.ts";
import type { MekItem } from "../core/types.ts";
import { range } from "./Scale.tsx";
import { WordPile } from "./WordPile.tsx";

/** The result of a round, with the words from it in a pile. */
export function Score({ right, items, detail, again, againLabel }: {
  right: number;
  items: MekItem[];
  detail: string;
  again(): void;
  againLabel: string;
}) {
  const cards = useMemo(() => allCards(items).slice(0, innerWidth < 640 ? 7 : 12), [items]);
  const [open, setOpen] = useState<number | null>(null);
  const guess = estimate(right, items.length);
  const card = open === null ? null : cards[open]!;
  return (
    <section className="score" aria-label="Resultat">
      <strong role="status">
        {right} av {items.length} rätt
      </strong>
      {items.length >= 10 && (
        <p className="worth">
          <b>ca {decimal(guess.score)}</b>
          <span>i normerad poäng om hela verbala delen gick lika bra (spann {range(guess)}, tabellen från {VERBAL.name}).</span>
        </p>
      )}
      <p>{detail}</p>
      <button type="button" className="main sun" onClick={again}>{againLabel}</button>
      <p className="meaning" aria-live="polite">
        {card ? <><b>{card.word}</b> {card.meaning}</> : "Orden från omgången. Tryck på ett för att se vad det betyder."}
      </p>
      <WordPile tiles={cards} label="Ord från omgången" pressed={open} onPick={setOpen} />
    </section>
  );
}

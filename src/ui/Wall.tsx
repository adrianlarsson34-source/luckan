import { useState } from "react";
import { countStatuses, statusOf, strength, type Deck, type Status } from "../core/memory.ts";
import type { Card } from "../core/words.ts";
import { WordQueue, type Shown } from "./WordQueue.tsx";

export const STATUS_NAMES: Record<Status, string> = { new: "Nya", learning: "Övar", known: "Kan", learned: "Sitter" };
const STATUSES: Status[] = ["new", "learning", "known", "learned"];

/** One small gap per word. It fills as the word is remembered better, and turns yellow once it is learned. */
export function Wall({ deck, words, latest }: { deck: Deck; words: readonly Card[]; latest?: string }) {
  const [open, setOpen] = useState<{ start: Shown; word?: string } | null>(null);
  const count = countStatuses(words, deck);
  const seen = words.filter(({ word }) => deck[word]).sort((a, b) => deck[a.word]!.added - deck[b.word]!.added);
  const order = [...seen, ...words.filter(({ word }) => !deck[word])];
  return (
    <section className="wall">
      <h2>Dina {words.length} ord</h2>
      <div className="counts">
        {STATUSES.map((status) => (
          <button key={status} type="button" className={status} onClick={() => setOpen({ start: status })}>
            <b>{count[status]}</b> <span>{status === "new" ? "Nya kvar" : STATUS_NAMES[status]}</span>
          </button>
        ))}
      </div>
      {/* The squares are too small to be a button each, so the whole wall is one and the pressed square decides where the list starts. */}
      <button
        type="button"
        className="gaps"
        aria-label="Se alla ord som väntar och när de kommer tillbaka"
        onClick={(event) => {
          const word = (event.target as HTMLElement).closest<HTMLElement>("[data-word]")?.dataset.word;
          setOpen({ start: word && !deck[word] ? "new" : "seen", word });
        }}
      >
        {order.map(({ word }) => {
          const status = statusOf(deck[word]);
          return (
            <i key={word === latest ? `${word} ${deck[word]?.reps}` : word} data-word={word} className={word === latest ? `${status} latest` : status}>
              <b style={{ height: `${strength(deck[word]) * 100}%` }} />
            </i>
          );
        })}
      </button>
      <button type="button" className="main sun" onClick={() => setOpen({ start: "seen" })}>Se när orden kommer tillbaka</button>
      <p>Varje ruta är ett ord. Den fylls när du minns ordet flera gånger med längre och längre mellanrum, och blir gul när det sitter i minst tre veckor. <a href="#om">Så fungerar repetitionen</a></p>
      {open && <WordQueue deck={deck} words={words} start={open.start} word={open.word} close={() => setOpen(null)} />}
    </section>
  );
}

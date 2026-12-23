import { memo, useEffect, useState, type CSSProperties } from "react";
import { countStatuses, statusOf, strength, waits, type Deck, type Status } from "../core/memory.ts";
import type { Card } from "../core/words.ts";
import { Synonyms } from "./Synonyms.tsx";
import { WordQueue, type Shown } from "./WordQueue.tsx";

export const STATUS_NAMES: Record<Status, string> = { new: "Nya", learning: "Övar", known: "Kan", learned: "Sitter" };
/** More squares than this would make the page very long. Every word that has been practised is always shown. */
const MOST = 1500;
const STATUSES: Status[] = ["new", "learning", "known", "learned"];

/** The word behind a pressed square, and where the square is within the wall. */
type Peek = { card: Card; x: number; y: number };

/** The square nearest to a press. They are small, so a finger often lands between two. */
function nearest(wall: HTMLElement, x: number, y: number): HTMLElement | null {
  let best: HTMLElement | null = null;
  let shortest = Infinity;
  for (const square of wall.querySelectorAll<HTMLElement>("[data-word]")) {
    const box = square.getBoundingClientRect();
    const distance = Math.hypot(box.x + box.width / 2 - x, box.y + box.height / 2 - y);
    if (distance < shortest) [best, shortest] = [square, distance];
  }
  return best;
}

/** One small gap per word. It fills as the word is remembered better, and turns yellow once it is learned. Drawn again only when a word has changed, since there can be thousands. */
export const Wall = memo(function Wall({ deck, words, latest }: { deck: Deck; words: readonly Card[]; latest?: string }) {
  const [peek, setPeek] = useState<Peek | null>(null);
  const [open, setOpen] = useState<{ start: Shown; word?: string } | null>(null);
  const count = countStatuses(words, deck);
  const seen = words.filter(({ word }) => deck[word]).sort((a, b) => deck[a.word]!.added - deck[b.word]!.added);
  const order = [...seen, ...words.filter(({ word }) => !deck[word])].slice(0, Math.max(MOST, seen.length + 300));

  useEffect(() => {
    if (!peek) return;
    const away = (event: PointerEvent) => !(event.target as Element).closest(".gaps, .peek") && setPeek(null);
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setPeek(null);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", onKey);
    };
  }, [peek]);

  const memory = peek ? deck[peek.card.word] : undefined;
  return (
    <section className="wall">
      <h2>Dina {words.length.toLocaleString("sv-SE")} ord</h2>
      <div className="counts">
        {STATUSES.map((status) => (
          <button key={status} type="button" className={status} onClick={() => setOpen({ start: status })}>
            <b>{count[status].toLocaleString("sv-SE")}</b> <span>{status === "new" ? "Nya kvar" : STATUS_NAMES[status]}</span>
          </button>
        ))}
      </div>
      <div className="gaps-box">
        {/* The squares are too small to be a button each, so the whole wall is one. From the keyboard it opens the list. */}
        <button
          type="button"
          className="gaps"
          aria-label="Se alla ord som väntar och när de kommer tillbaka"
          onClick={(event) => {
            if (!event.detail) return setOpen({ start: "seen" });
            const square = nearest(event.currentTarget, event.clientX, event.clientY)!;
            const card = words.find(({ word }) => word === square.dataset.word)!;
            setPeek(card.word === peek?.card.word ? null : { card, x: square.offsetLeft + square.offsetWidth / 2, y: square.offsetTop });
          }}
        >
          {order.map(({ word }) => {
            const status = statusOf(deck[word]);
            return (
              <i key={word === latest ? `${word} ${deck[word]?.reps}` : word} data-word={word} className={`${status}${word === latest ? " latest" : ""}${word === peek?.card.word ? " picked" : ""}`}>
                <b style={{ height: `${strength(deck[word]) * 100}%` }} />
              </i>
            );
          })}
        </button>
        <div aria-live="polite">
          {peek && (
            <div key={peek.card.word} className="peek" style={{ "--x": `${peek.x}px`, "--y": `${peek.y}px` } as CSSProperties}>
              <b>{peek.card.word}</b>
              <span>{peek.card.meaning}</span>
              <Synonyms of={peek.card.synonyms} />
              <small>{!memory ? "Du har inte övat på ordet än" : waits(memory, Date.now()) === "nu" ? "Dags att repetera nu" : `Kommer tillbaka ${waits(memory, Date.now())}`}</small>
              {memory && <button type="button" onClick={() => { setPeek(null); setOpen({ start: "seen", word: peek.card.word }); }}>Visa i listan</button>}
            </div>
          )}
        </div>
      </div>
      {order.length < words.length && <p>Och {(words.length - order.length).toLocaleString("sv-SE")} nya ord till.</p>}
      <button type="button" className="main sun" onClick={() => setOpen({ start: "seen" })}>Se när orden kommer tillbaka</button>
      <p>Varje ruta är ett ord, tryck på en så ser du vilket. Den fylls när du minns ordet flera gånger med längre och längre mellanrum, och blir gul när det sitter i minst tre veckor. <a href="#sa-funkar/repetition">Så fungerar repetitionen</a></p>
      {open && <WordQueue deck={deck} words={words} start={open.start} word={open.word} close={() => setOpen(null)} />}
    </section>
  );
});

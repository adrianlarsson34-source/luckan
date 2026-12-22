import { useEffect, useRef, useState } from "react";
import { comesBackSoon, statusOf, strength, waits, type Deck, type Memory, type Status } from "../core/memory.ts";
import type { Card } from "../core/words.ts";
import { calm } from "./motion.ts";
import { useParts } from "./words.tsx";
import { STATUS_NAMES } from "./Wall.tsx";

/** "seen" is every word that has been practised and is waiting to come back. */
export type Shown = "seen" | Status;
const FILTERS: Record<Shown, string> = { seen: "Alla som väntar", learning: "Övar", known: "Kan", learned: "Sitter", new: "Nya" };

const upper = (text: string) => text[0]!.toUpperCase() + text.slice(1);
const dayOf = (due: number) => new Date(due).toLocaleDateString("sv-SE", { weekday: "long", day: "numeric", month: "long" });

/** All words in the order they come back. Opens over the page and starts at the word that was pressed. */
export function WordQueue({ deck, words, start, word, close }: { deck: Deck; words: readonly Card[]; start: Shown; word?: string; close(): void }) {
  const [shown, setShown] = useState(start);
  const dialog = useRef<HTMLDialogElement>(null);
  const now = Date.now();

  useEffect(() => {
    dialog.current!.showModal();
    if (word) dialog.current!.querySelector(".picked")?.scrollIntoView({ block: "center" });
    // Only when it opens.
  }, []);

  const count = (id: Shown) => words.filter((card) => (id === "seen" ? deck[card.word] : statusOf(deck[card.word]) === id)).length;
  const listed = words
    .filter((card) => (shown === "seen" ? deck[card.word] : statusOf(deck[card.word]) === shown))
    .sort((a, b) => (deck[a.word]?.due ?? 0) - (deck[b.word]?.due ?? 0));
  const { limit, more } = useParts(listed.length, shown, word ? listed.findIndex((card) => card.word === word) : 0);
  const groupOf = (memory: Memory | undefined) => {
    if (!memory) return "Inte sedda än";
    if (comesBackSoon(memory, now)) return "Dags nu";
    return `${upper(waits(memory, now))}${memory.scheduled_days >= 1 ? `|${dayOf(memory.due)}` : ""}`;
  };
  const groups = new Map<string, Card[]>();
  for (const card of listed.slice(0, limit)) {
    const group = groupOf(deck[card.word]);
    const list = groups.get(group);
    if (list) list.push(card);
    else groups.set(group, [card]);
  }

  const shut = async () => {
    if (!calm()) await dialog.current?.animate({ translate: "0 40px", opacity: 0 }, { duration: 160, easing: "ease-in", fill: "forwards" }).finished.catch(() => {});
    close();
  };
  return (
    <dialog
      ref={dialog}
      className="queue"
      aria-label="Ord som väntar"
      onCancel={(event) => { event.preventDefault(); void shut(); }}
      onClose={close}
      onClick={(event) => event.target === dialog.current && void shut()}
    >
      <div>
        <header>
          <h2>Ord som väntar</h2>
          <button type="button" className="quiet" onClick={() => void shut()}>Stäng</button>
          <div className="chips" role="group" aria-label="Visa">
            {(Object.keys(FILTERS) as Shown[]).map((id) => (
              <button key={id} type="button" aria-pressed={shown === id} onClick={() => setShown(id)}>{FILTERS[id]} <small>{count(id)}</small></button>
            ))}
          </div>
        </header>
        <div className="waiting" key={shown} tabIndex={0} role="region" aria-label={FILTERS[shown]}>
          {listed.length === 0 && (
            <p>{shown === "new" ? "Du har sett alla ord." : shown === "learned" ? "Inga ord sitter än. Det tar några veckor, eftersom ordet ska ha kommit tillbaka flera gånger med längre och längre mellanrum." : "Inga ord här än. Öva med ordkorten så fylls listan på."}</p>
          )}
          {[...groups].map(([group, list]) => {
            const [when, day] = group.split("|");
            return (
              <section key={group}>
                <h3>{when} <small>{day}</small></h3>
                <ul>
                  {list.map((card) => (
                    <li key={card.word} className={card.word === word ? "picked" : undefined}>
                      <i className={statusOf(deck[card.word])} aria-hidden="true"><b style={{ height: `${strength(deck[card.word]) * 100}%` }} /></i>
                      <span><b>{card.word}</b> {card.meaning}</span>
                      <small>{STATUS_NAMES[statusOf(deck[card.word])]}</small>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          {more}
        </div>
      </div>
    </dialog>
  );
}

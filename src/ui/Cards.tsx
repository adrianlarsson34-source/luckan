import { useEffect, useMemo, useRef, useState } from "react";
import { comesBackSoon, learnedCount, NEW_PER_DAY, newToday, Rating, review, session, type Deck, type Grade } from "../core/memory.ts";
import type { Card } from "../core/words.ts";
import { calm } from "./motion.ts";
import { play } from "./sound.ts";
import { MEMORY_KEY, useStored } from "./store.ts";

const GRADES: { grade: Grade; name: string; hint: string; kind: string }[] = [
  { grade: Rating.Again, name: "Minns inte", hint: "fel eller nästan", kind: "again" },
  { grade: Rating.Hard, name: "Svårt", hint: "rätt till slut", kind: "hard" },
  { grade: Rating.Good, name: "Minns", hint: "rätt", kind: "good" },
  { grade: Rating.Easy, name: "Lätt", hint: "rätt direkt", kind: "easy" },
];

/** Word cards with spaced repetition: each word comes back just before it is likely to be forgotten. */
export function Cards({ cards }: { cards: Card[] }) {
  const [deck, setDeck] = useStored<Deck>(MEMORY_KEY, {});
  const [queue, setQueue] = useState(() => session(cards, deck, Date.now(), NEW_PER_DAY - newToday(deck, Date.now())));
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(0);
  const top = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ x: number; dx: number } | null>(null);
  const swiped = useRef(false);
  const leaving = useRef(false);
  const byWord = useMemo(() => new Map(cards.map((card) => [card.word, card])), [cards]);
  const card = queue.length ? byWord.get(queue[0]!) : undefined;

  const flip = () => {
    play("flip");
    setOpen((value) => !value);
  };

  const answer = async (grade: Grade) => {
    if (!card || !open || leaving.current) return;
    leaving.current = true;
    const known = grade !== Rating.Again;
    const element = top.current;
    if (element && !calm()) {
      const from = getComputedStyle(element).translate;
      await element.animate(
        [{ translate: from === "none" ? "0px 0px" : from }, { translate: `${known ? 130 : -130}% ${known ? -8 : 30}%`, rotate: known ? "14deg" : "-20deg", opacity: 0 }],
        { duration: 280, easing: "ease-in", fill: "forwards" },
      ).finished.catch(() => {});
    }
    play(known ? "right" : "wrong");
    const now = Date.now();
    const next = review(deck, card.word, grade, now);
    const rest = queue.slice(1);
    const again = comesBackSoon(next[card.word]!, now);
    setDeck(next);
    // A word that needs another look comes back after a few others.
    setQueue(again ? rest.toSpliced(grade === Rating.Again ? 3 : 7, 0, card.word) : rest);
    if (!again) setDone((n) => n + 1);
    setOpen(false);
    leaving.current = false;
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || !card) return;
      const picked = GRADES[Number(event.key) - 1];
      if (picked) void answer(picked.grade);
      else if (event.key === "ArrowRight") void answer(Rating.Good);
      else if (event.key === "ArrowLeft") void answer(Rating.Again);
      else if (event.key === " " && !(event.target as HTMLElement).closest("button, a")) {
        event.preventDefault();
        flip();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const unseen = cards.length - Object.keys(deck).length;
  return (
    <section className="page cards">
      <div className="heading">
        <h1>Repetera ord</h1>
        <p className="streak"><b>{learnedCount(deck)}</b> av {cards.length} ord sitter</p>
      </div>
      {card ? (
        <>
          <div className="stack">
            {queue.slice(1, 3).reverse().map((next, i, shown) => (
              <div key={next} className="sheet" style={{ rotate: `${(shown.length - i) * 2.5}deg` }} aria-hidden="true" />
            ))}
            <button
              key={`${card.word} ${deck[card.word]?.reps ?? 0}`}
              ref={top}
              type="button"
              className={open ? "flip open" : "flip"}
              aria-label={open ? `${card.word}: ${card.meaning}` : `${card.word}. Vänd kortet.`}
              onClick={() => (swiped.current ? (swiped.current = false) : flip())}
              onPointerDown={(event) => {
                swiped.current = false;
                if (!open) return;
                drag.current = { x: event.clientX, dx: 0 };
                event.currentTarget.setPointerCapture(event.pointerId);
              }}
              onPointerMove={(event) => {
                if (!drag.current) return;
                const dx = event.clientX - drag.current.x;
                drag.current.dx = dx;
                if (Math.abs(dx) > 8) swiped.current = true;
                if (swiped.current) {
                  event.currentTarget.style.translate = `${dx}px 0`;
                  event.currentTarget.style.rotate = `${dx / 24}deg`;
                }
              }}
              onPointerUp={(event) => {
                const dx = drag.current?.dx ?? 0;
                drag.current = null;
                if (Math.abs(dx) > 110) return void answer(dx > 0 ? Rating.Good : Rating.Again);
                event.currentTarget.style.translate = event.currentTarget.style.rotate = "";
              }}
              onPointerCancel={(event) => {
                drag.current = null;
                event.currentTarget.style.translate = event.currentTarget.style.rotate = "";
              }}
            >
              <span className="inner">
                <span className="front"><b>{card.word}</b><small>Säg vad det betyder, vänd sedan</small></span>
                <span className="back"><small>{card.word}</small><b>{card.meaning}</b></span>
              </span>
            </button>
          </div>
          {open ? (
            <div className="grades" role="group" aria-label="Hur gick det?">
              {GRADES.map(({ grade, name, hint, kind }) => (
                <button key={kind} type="button" className={kind} onClick={() => void answer(grade)}>
                  <b>{name}</b>
                  <small>{hint}</small>
                </button>
              ))}
            </div>
          ) : (
            <button type="button" className="main reveal" onClick={flip}>Visa svaret</button>
          )}
          <p className="lead">{queue.length} kvar just nu. Välj hur det gick, så räknar sidan ut när du behöver se ordet igen. <a href="#om">Så fungerar det</a></p>
        </>
      ) : (
        <div className="paper">
          <h2 className="big">{done ? "Klart för i dag" : "Inget att repetera just nu"}</h2>
          <p>{done ? `Du gick igenom ${done} ord. ` : ""}Orden kommer tillbaka strax innan du riskerar att glömma dem. Kom tillbaka i morgon, det ger mer än att plugga allt på en gång.</p>
          <div className="go">
            <a className="main" href="#ordtest">Gör ett ordtest</a>
            {unseen > 0 && (
              <button type="button" className="quiet" onClick={() => setQueue(session(cards, deck, Date.now(), NEW_PER_DAY))}>
                Ta {Math.min(NEW_PER_DAY, unseen)} nya ord till
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

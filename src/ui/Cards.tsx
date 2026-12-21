import { useEffect, useRef, useState } from "react";
import { knownCount, pickCards, review, type Card, type Deck } from "../core/cards.ts";
import { calm } from "./motion.ts";
import { play } from "./sound.ts";
import { useStored } from "./store.ts";

const ROUND = 10;

/** Word cards with spaced repetition: words you know come back later and later. */
export function Cards({ cards }: { cards: Card[] }) {
  const [deck, setDeck] = useStored<Deck>("luckan.words", {});
  const [round, setRound] = useState(() => pickCards(cards, deck, Date.now(), ROUND));
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState(false);
  const [known, setKnown] = useState(0);
  const top = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ x: number; dx: number } | null>(null);
  const swiped = useRef(false);
  const leaving = useRef(false);
  const card = round[at];

  const flip = () => {
    play("flip");
    setOpen((value) => !value);
  };

  const answer = async (yes: boolean) => {
    if (!card || leaving.current) return;
    leaving.current = true;
    const element = top.current;
    if (element && !calm()) {
      const from = getComputedStyle(element).translate;
      await element.animate(
        [{ translate: from === "none" ? "0px 0px" : from }, { translate: `${yes ? 130 : -130}% ${yes ? -8 : 30}%`, rotate: yes ? "14deg" : "-20deg", opacity: 0 }],
        { duration: 280, easing: "ease-in", fill: "forwards" },
      ).finished.catch(() => {});
    }
    play(yes ? "right" : "wrong");
    setDeck((before) => review(before, card.word, yes, Date.now()));
    if (yes) setKnown((n) => n + 1);
    setOpen(false);
    setAt((n) => n + 1);
    leaving.current = false;
  };

  const again = () => {
    setRound(pickCards(cards, deck, Date.now(), ROUND));
    setAt(0);
    setKnown(0);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || !card) return;
      if (event.key === "ArrowRight" && open) void answer(true);
      else if (event.key === "ArrowLeft" && open) void answer(false);
      else if (event.key === " " && !(event.target as HTMLElement).closest("button, a")) {
        event.preventDefault();
        flip();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const learned = knownCount(deck);
  return (
    <section className="page cards">
      <div className="heading">
        <h1>Ordkort</h1>
        <p className="streak"><b>{learned}</b> av {cards.length} ord sitter</p>
      </div>
      {card ? (
        <>
          <div className="stack">
            {round.slice(at + 1, at + 3).reverse().map((next, i, shown) => (
              <div key={next.word} className="sheet" style={{ rotate: `${(shown.length - i) * 2.5}deg` }} aria-hidden="true" />
            ))}
            <button
              key={card.word}
              ref={top}
              type="button"
              className={open ? "flip open" : "flip"}
              aria-label={open ? `${card.word}: ${card.meaning}` : `${card.word}. Vänd kortet.`}
              onClick={() => (swiped.current ? (swiped.current = false) : flip())}
              onPointerDown={(event) => {
                swiped.current = false;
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
                if (Math.abs(dx) > 110) return void answer(dx > 0);
                event.currentTarget.style.translate = event.currentTarget.style.rotate = "";
              }}
              onPointerCancel={(event) => {
                drag.current = null;
                event.currentTarget.style.translate = event.currentTarget.style.rotate = "";
              }}
            >
              <span className="inner">
                <span className="front"><b>{card.word}</b><small>Tryck för att vända</small></span>
                <span className="back"><small>{card.word}</small><b>{card.meaning}</b></span>
              </span>
            </button>
          </div>
          <div className="judge">
            <button type="button" className="quiet" onClick={() => void answer(false)}>Öva mer</button>
            <span>{at + 1} av {round.length}</span>
            <button type="button" className="main" onClick={() => void answer(true)}>Kan ordet</button>
          </div>
          <p className="lead">Svep åt höger om du kan ordet, åt vänster om du vill öva mer. Ord du kan kommer tillbaka med längre och längre mellanrum.</p>
        </>
      ) : (
        <div className="paper">
          {round.length ? (
            <>
              <h2 className="big">Du kunde {known} av {round.length}</h2>
              <p>Orden du missade kommer först i nästa omgång.</p>
              <button type="button" className="main" onClick={again}>Tio ord till</button>
            </>
          ) : (
            <>
              <h2 className="big">Inga ord att repetera just nu</h2>
              <p>Du har gått igenom alla. De kommer tillbaka när det är dags att repetera.</p>
              <a className="main" href="#trana">Träna uppgifter</a>
            </>
          )}
        </div>
      )}
    </section>
  );
}

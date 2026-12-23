import { useEffect, useRef, useState } from "react";
import { daily } from "virtual:front";
import { dayNumber } from "../core/daily.ts";
import { addSeen, type Deck } from "../core/memory.ts";
import type { Beads } from "./beads.ts";
import { Example } from "./Example.tsx";
import { play } from "./sound.ts";
import { isDeck, MEMORY_KEY, useStored } from "./store.ts";

/** One word a day from a real exam, the same for everyone. The meaning is hidden, so that the visitor tries first. The colour spreads through the word when it is shown. */
export function DailyWord({ beads }: { beads: Beads | null }) {
  const [{ word, meaning, example, exam }] = useState(() => daily[dayNumber(new Date()) % daily.length]!);
  const [deck, setDeck] = useStored<Deck>(MEMORY_KEY, {}, isDeck);
  const [open, setOpen] = useState(false);
  const name = useRef<HTMLParagraphElement>(null);
  const answer = useRef<HTMLParagraphElement>(null);
  const add = () => setDeck((before) => addSeen(before, word, Date.now()));
  useEffect(() => {
    if (open) answer.current!.focus({ preventScroll: true });
  }, [open]);
  return (
    <section className="tall wrap day-word" aria-labelledby="day-word">
      <h2 id="day-word">Dagens ord</h2>
      <p ref={name} className="huge" data-beads="text" data-text={word} data-dim=""><span className="plain-text">{word}</span></p>
      <div className="told-word">
        {open ? (
          <>
            <p ref={answer} tabIndex={-1} className="means">{meaning}</p>
            <p><Example text={example} /></p>
            {deck[word] ? <p>Ordet ligger bland <a href="#ordkort">dina repetitioner</a>.</p> : <button type="button" className="quiet" onClick={add}>Lägg till i mina ord</button>}
          </>
        ) : (
          <>
            <p>Kom på provet {exam}. Vet du vad det betyder?</p>
            <button type="button" className="main" onClick={(event) => { beads?.spread(name.current!, event.currentTarget); play("snap"); setOpen(true); }}>Visa betydelsen</button>
          </>
        )}
      </div>
    </section>
  );
}

import { useState, type CSSProperties } from "react";
import { daily } from "virtual:front";
import { dayNumber } from "../core/daily.ts";
import { addSeen, type Deck } from "../core/memory.ts";
import { Example } from "./Example.tsx";
import { isDeck, MEMORY_KEY, useStored } from "./store.ts";

/** One word a day from a real exam, the same for everyone. The meaning is hidden, so that the visitor tries first. */
export function DailyWord() {
  const [{ word, meaning, example, exam }] = useState(() => daily[dayNumber(new Date()) % daily.length]!);
  const [deck, setDeck] = useStored<Deck>(MEMORY_KEY, {}, isDeck);
  const [open, setOpen] = useState(false);
  const add = () => setDeck((before) => addSeen(before, word, Date.now()));
  return (
    <section className="day-word" aria-labelledby="day-word">
      <div>
        <h2 id="day-word">Dagens ord</h2>
        <strong style={{ "--letters": Math.max(6, word.length) } as CSSProperties}>{word}</strong>
        <p>Kom på provet {exam}</p>
      </div>
      <div className="told-word" aria-live="polite">
        {open ? (
          <>
            <b>{meaning}</b>
            <Example text={example} />
            {deck[word] ? <p>Ordet ligger bland <a href="#ordkort">dina repetitioner</a>.</p> : <button type="button" className="main" onClick={add}>Lägg till i mina ord</button>}
          </>
        ) : (
          <>
            <p className="wide-only">Vet du vad det betyder?</p>
            <button type="button" className="main" onClick={() => setOpen(true)}>Visa betydelsen</button>
          </>
        )}
      </div>
    </section>
  );
}

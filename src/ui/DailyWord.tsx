import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { daily } from "virtual:front";
import { dayNumber } from "../core/daily.ts";
import { addSeen, type Deck } from "../core/memory.ts";
import { Example } from "./Example.tsx";
import { play } from "./sound.ts";
import { isDeck, MEMORY_KEY, useStored } from "./store.ts";

const today = () => daily[dayNumber(new Date()) % daily.length]!;

/** One word a day from a real exam, the same for everyone. The meaning is hidden, so that the visitor tries first. */
export function DailyWord() {
  const [{ word, meaning, example, exam }] = useState(today);
  const [deck, setDeck] = useStored<Deck>(MEMORY_KEY, {}, isDeck);
  const [open, setOpen] = useState(false);
  const id = useId();
  const answer = useRef<HTMLParagraphElement>(null);
  const add = () => setDeck((before) => addSeen(before, word, Date.now()));
  useEffect(() => {
    if (open) answer.current!.focus({ preventScroll: true });
  }, [open]);
  return (
    <section className="day-word" aria-labelledby={id}>
      <h2 id={id}>Dagens ord</h2>
      <p className={open ? "word open" : "word"}>{word}</p>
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
            <button type="button" className="main" onClick={() => { play("snap"); setOpen(true); }}>Visa betydelsen</button>
          </>
        )}
      </div>
    </section>
  );
}

/** The day whose word has been opened, so that it stops calling for attention. */
const SEEN_KEY = "luckan-dagens-ord";
const seenToday = () => { try { return sessionStorage.getItem(SEEN_KEY) === String(dayNumber(new Date())); } catch { return false; } };

/** The word of the day in the menu, where there is room for it. Elsewhere it stands on the start page. */
export function DayWordMenu() {
  const [open, setOpen] = useState(false);
  const [{ word }] = useState(today);
  const [seen, setSeen] = useState(seenToday);
  const box = useRef<HTMLDivElement>(null);
  const press = () => {
    setOpen(!open);
    setSeen(true);
    try { sessionStorage.setItem(SEEN_KEY, String(dayNumber(new Date()))); } catch { /* It may be called for again. */ }
  };
  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => { if (event.type === "hashchange" || !box.current!.contains(event.target as Node)) setOpen(false); };
    const kinds = ["hashchange", "pointerdown", "focusin"];
    for (const kind of kinds) addEventListener(kind, close);
    return () => { for (const kind of kinds) removeEventListener(kind, close); };
  }, [open]);
  return (
    <div ref={box} className={seen ? "word-menu" : "word-menu lively"} onKeyDown={(event) => { if (event.key === "Escape") { setOpen(false); box.current!.querySelector("button")!.focus(); } }}>
      <button type="button" aria-expanded={open} onClick={press}>Dagens ord <b><span className="sr">{word}</span><span aria-hidden="true">{[...word].map((letter, i) => <i key={i} style={{ "--i": i } as CSSProperties}>{letter === " " ? "\u00a0" : letter}</i>)}</span></b></button>
      {open && <div className="word-panel"><DailyWord /></div>}
    </div>
  );
}

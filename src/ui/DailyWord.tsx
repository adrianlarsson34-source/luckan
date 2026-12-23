import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { daysLeft, midnight } from "../core/exams.ts";
import { useExam } from "./ExamDay.tsx";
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

/** Whether the visitor has stopped the letters. */
export const STILL_KEY = "luckan.ord-stilla";

/** The word of the day and the days left in the menu, where there is room for them. Elsewhere they stand on the start page. */
export function DayWordMenu() {
  const [open, setOpen] = useState(false);
  const [{ word }] = useState(today);
  const [quiet, setQuiet] = useStored(STILL_KEY, false);
  const { day } = useExam();
  const left = day ? daysLeft(midnight(day), Date.now()).days : 0;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => { if (event.type === "hashchange" || !box.current!.contains(event.target as Node)) setOpen(false); };
    const kinds = ["hashchange", "pointerdown", "focusin"];
    for (const kind of kinds) addEventListener(kind, close);
    return () => { for (const kind of kinds) removeEventListener(kind, close); };
  }, [open]);
  return (
    <div ref={box} className={quiet ? "word-menu quiet-word" : "word-menu"} onKeyDown={(event) => { if (event.key === "Escape") { setOpen(false); box.current!.querySelector("button")!.focus(); } }}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>Dagens ord <b><span className="sr">{word}</span><span aria-hidden="true">{[...word].map((letter, i) => <i key={i} style={{ "--i": i } as CSSProperties}>{letter === " " ? "\u00a0" : letter}</i>)}</span></b></button>
      <button type="button" className="stopper" aria-pressed={quiet} aria-label="Stoppa bokstäverna" onClick={() => setQuiet(!quiet)} />
      {left > 0 && <a className={word.length > 9 ? "left roomy" : "left"} href="#mal"><b>{left}</b> {left === 1 ? "dag" : "dagar"} <span className="to-exam">till provet</span><span className="to-go">kvar</span></a>}
      {open && <div className="word-panel"><DailyWord /></div>}
    </div>
  );
}

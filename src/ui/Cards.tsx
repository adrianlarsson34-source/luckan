import { useEffect, useMemo, useRef, useState } from "react";
import { comesBack, comesBackSoon, dueWords, finishedToday, newToday, Rating, review, session, type Deck, type Grade, type Memory } from "../core/memory.ts";
import { afterAnswer, LAP, lapName, stillWaiting } from "../core/queue.ts";
import { partsOf } from "../core/parts.ts";
import type { MekItem } from "../core/types.ts";
import type { Card } from "../core/words.ts";
import { calm } from "./motion.ts";
import { play } from "./sound.ts";
import { isDeck, MEMORY_KEY, useStored, type Progress } from "./store.ts";
import { PacePicker, useExam, usePace } from "./ExamDay.tsx";
import { Example } from "./Example.tsx";
import { countAnswers, countCard } from "./days.ts";
import { Offer } from "./Offer.tsx";
import { Missed } from "./Missed.tsx";
import { BuiltOf } from "./Parts.tsx";
import { Synonyms } from "./Synonyms.tsx";
import { Wall } from "./Wall.tsx";
import { Why } from "./Why.tsx";

/** With this much on the back, a short phone has no room for the word parts as well. */
const isLong = ({ word, meaning, synonyms = [], example = "" }: Card) =>
  [meaning, ...synonyms, ...partsOf(word).map(({ part, meaning: means }) => `${part} ${means}`), example].join(", ").length > 100;

const GRADES: { grade: Grade; name: string; hint: string }[] = [
  { grade: Rating.Again, name: "Minns inte", hint: "fel eller nästan rätt" },
  { grade: Rating.Hard, name: "Svårt", hint: "rätt efter en stund" },
  { grade: Rating.Good, name: "Minns", hint: "rätt" },
  { grade: Rating.Easy, name: "Lätt", hint: "rätt på en gång" },
];
/** A second tap this soon after a card was dealt or turned is a slip. */
const SLIP = 300;
/** With more words than this, the row becomes one bar. */
const MOST_SLOTS = 30;

/** The words of this lap: one small gap each, half full while the word is still coming back. */
function Today({ done, started, total }: { done: number; started: number; total: number }) {
  return (
    <div className="today">
      <p><b>{done}</b> av {total} klara</p>
      {total > MOST_SLOTS ? (
        <div className="slots" aria-hidden="true"><i className="bar-slot next"><b style={{ width: `${(100 * done) / total}%` }} /></i></div>
      ) : (
        <div className="slots" aria-hidden="true">
          {Array.from({ length: total }, (_, i) => (
            <i key={i} className={i < done ? "done" : i === done ? "next" : ""}>
              <b style={{ width: i < done ? "100%" : i < done + started ? "50%" : 0 }} />
            </i>
          ))}
        </div>
      )}
    </div>
  );
}

/** The words finished today, grouped by the day they come back. */
function ComingBack({ deck, words }: { deck: Deck; words: string[] }) {
  const now = Date.now();
  const groups = new Map<string, string[]>();
  for (const word of words.toSorted((a, b) => deck[a]!.due - deck[b]!.due)) {
    const when = comesBack(deck[word]!, now);
    groups.set(when, [...(groups.get(when) ?? []), word]);
  }
  return (
    <dl className="coming">
      {[...groups].map(([when, list]) => (
        <div key={when}><dt>{when}</dt><dd>{list.join(", ")}</dd></div>
      ))}
    </dl>
  );
}

/** How many extra new words the visitor can choose. */
const MORE = [5, 10, 15, 20, 30, 50];

/** Word cards with spaced repetition: each word comes back just before it is likely to be forgotten. */
export function Cards({ cards, items, answers }: { cards: Card[]; /** The MEK questions, and how they have been answered. */ items: readonly MekItem[]; answers: Progress["answers"] }) {
  const [deck, setDeck] = useStored<Deck>(MEMORY_KEY, {}, isDeck);
  const today = new Date().setHours(0, 0, 0, 0);
  /** New words the visitor has asked for on top of the daily ones. */
  const [extra, setExtra] = useStored("luckan.extra", { day: 0, words: 0 });
  const { time: exam } = useExam();
  const started = newToday(deck, Date.now());
  const added = extra.day === today ? extra.words : 0;
  const left = cards.length - Object.keys(deck).length + started;
  const { pace } = usePace(cards.length, deck);
  const newLeft = pace + added - started;
  const [queue, setQueue] = useState(() => session(cards, deck, Date.now(), newLeft));
  /** The words asked before the next pause, so that a long queue never has to be taken at once. Extra words were asked for, so they come together. */
  const [lap, setLap] = useState(() => (added ? queue : queue.slice(0, LAP)));
  /** Whether each word in the lap was remembered the first time it was asked. */
  const [recalled, setRecalled] = useState<Record<string, boolean>>({});
  /** Counts the cards shown, so that each one is dealt anew. */
  const [turn, setTurn] = useState(0);
  const [open, setOpen] = useState(false);
  /** The latest answer, and how things were before it. */
  const [last, setLast] = useState<{ word: string; memory: Memory | undefined; /** The first answer to the word in this lap. */ first: boolean } | null>(null);
  const page = useRef<HTMLElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLButtonElement>(null);
  const onward = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ x: number; dx: number } | null>(null);
  const swiped = useRef(false);
  const leaving = useRef(false);
  const changedAt = useRef(0);
  const byWord = useMemo(() => new Map(cards.map((card) => [card.word, card])), [cards]);
  const card = queue.length && lap.includes(queue[0]!) ? byWord.get(queue[0]!) : undefined;

  const flip = () => {
    if (leaving.current || performance.now() - changedAt.current < SLIP) return;
    play("flip");
    changedAt.current = performance.now();
    setOpen((value) => !value);
  };

  /** A word that comes back today goes under the pile. A finished one drops into today's row. */
  const leave = async (again: boolean) => {
    const element = top.current;
    if (!element || calm()) return;
    const { translate } = getComputedStyle(element);
    const from = { translate: translate === "none" ? "0px 0px" : translate, scale: "1", opacity: 1 };
    const gap = page.current?.querySelector(".slots .next")?.getBoundingClientRect();
    const box = element.getBoundingClientRect();
    const [x, y] = from.translate.split(" ").map(parseFloat) as [number, number?];
    const steps = again || !gap
      ? [from, { translate: "0px 34px", scale: "0.9", rotate: "2.5deg", opacity: 0 }]
      : [
          from,
          { translate: "0px 0px", scale: "0.3", rotate: "-6deg", opacity: 1, offset: 0.45 },
          {
            translate: `${gap.x + gap.width / 2 - box.x - box.width / 2 + x}px ${gap.y + gap.height / 2 - box.y - box.height / 2 + (y ?? 0)}px`,
            scale: String(gap.width / box.width),
            opacity: 1,
          },
        ];
    await element.animate(steps, { duration: again ? 240 : 420, easing: "ease-in-out", fill: "forwards" }).finished.catch(() => {});
  };

  const answer = async (grade: Grade, swipe = false) => {
    if (!card || !open || leaving.current || (!swipe && performance.now() - changedAt.current < SLIP)) return;
    leaving.current = true;
    const now = Date.now();
    const next = review(deck, card.word, grade, now, exam)[card.word]!;
    const again = comesBackSoon(next, now);
    const gone = leave(again);
    // Saved at once, in case the visitor leaves while the card is still moving.
    setDeck((before) => review(before, card.word, grade, now, exam));
    countAnswers();
    countCard();
    await gone;
    play(grade === Rating.Again ? "wrong" : "right");
    const first = !(card.word in recalled);
    setLast({ word: card.word, memory: deck[card.word], first });
    if (first) setRecalled({ ...recalled, [card.word]: grade !== Rating.Again });
    // A word that needs another look comes back after a few others.
    setQueue(afterAnswer(queue, lap, again ? (grade === Rating.Again ? 3 : 7) : null));
    setOpen(false);
    setTurn((n) => n + 1);
    changedAt.current = performance.now();
    leaving.current = false;
  };

  const undo = () => {
    if (!last || leaving.current) return;
    setDeck(({ [last.word]: _, ...others }) => (last.memory ? { ...others, [last.word]: last.memory } : others));
    setQueue([last.word, ...queue.filter((word) => word !== last.word)]);
    if (last.first) setRecalled(({ [last.word]: _, ...others }) => others);
    setLast(null);
    setOpen(true);
    setTurn((n) => n + 1);
  };

  /** The next lap. Words that were missed an hour ago go first. */
  const nextLap = (most: number) => {
    const back = dueWords(deck, Date.now()).filter((word) => byWord.has(word) && !queue.includes(word));
    const next = [...back, ...queue];
    setQueue(next);
    startLap(next.slice(0, most));
  };

  const startLap = (words: string[]) => {
    setLap(words);
    setRecalled({});
    setLast(null);
    changedAt.current = performance.now();
    setTurn((n) => n + 1);
  };

  /** As many new words as the visitor asks for, all in one lap. */
  const more = (count: number) => {
    // Someone may have taken more than the goal already, if the goal has been lowered since.
    setExtra({ day: today, words: Math.max(added, started - pace) + count });
    const next = session(cards.filter(({ word }) => !deck[word]), {}, Date.now(), count);
    setQueue(next);
    startLap(next);
    // The buttons are at the bottom of the page, and the count is at the top.
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  /** A higher number adds words to the pile at once. A lower one is handled where the pile is kept up to date. */
  useEffect(() => {
    const missing = pace + added - started - queue.filter((word) => !deck[word]).length;
    if (missing <= 0) return;
    const free = cards.filter(({ word }) => !deck[word] && !queue.includes(word));
    setQueue([...queue, ...session(free, {}, Date.now(), missing)]);
    // Only when the number changes, through the menu below the card or a new goal.
  }, [pace]);

  // Another tab may have finished some of the words. The card that is being answered stays.
  useEffect(() => {
    if (open || leaving.current) return;
    const left = stillWaiting(queue, deck, Date.now(), newLeft);
    if (left.length !== queue.length) setQueue(left);
  }, [deck, open, queue, newLeft]);

  // Missed words come back within the hour, also when the page is left open at the end.
  const [, look] = useState(0);
  useEffect(() => {
    if (queue.length) return;
    const timer = setInterval(() => look((n) => n + 1), 30_000);
    return () => clearInterval(timer);
  }, [queue.length]);

  // The buttons vanish with the card, so the keyboard moves to the next one.
  useEffect(() => {
    if (turn) (face.current ?? onward.current)?.focus({ preventScroll: true });
  }, [turn]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || !card || (event.target as HTMLElement).closest("input, select, dialog")) return;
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

  const now = Date.now();
  const finished = finishedToday(deck, now);
  const lapDone = lap.filter((word) => finished.includes(word));
  const lapLeft = lap.filter((word) => queue.includes(word) && !finished.includes(word));
  const right = lapDone.filter((word) => recalled[word]).length;
  /** Words that have become due again while the last page was shown. */
  const ready = queue.length ? 0 : dueWords(deck, now).filter((word) => byWord.has(word)).length;
  const laterToday = finished.some((word) => deck[word]!.scheduled_days < 1);
  const unseen = cards.length - Object.keys(deck).length;
  const settle = (element: HTMLElement) => {
    element.style.translate = element.style.rotate = "";
  };
  return (
    <section className="page cards" ref={page}>
      <div className="heading">
        <h1>Repetera ord</h1>
        {card && (
          <Today done={lapDone.length} started={lapLeft.filter((word) => (deck[word]?.last_review ?? 0) >= today).length} total={lapDone.length + lapLeft.length} />
        )}
      </div>
      {card ? (
        <div className="stack">
          {queue.slice(1, 3).reverse().map((next, i, shown) => (
            <div key={next} className="sheet" style={{ rotate: `${(shown.length - i) * 2.5}deg` }} aria-hidden="true" />
          ))}
          <div key={turn} ref={top} className={open ? "flip open" : "flip"}>
            <button
              ref={face}
              type="button"
              className="face"
              onKeyDown={(event) => event.repeat && event.preventDefault()}
              aria-label={open ? `${card.word}: ${card.meaning}. ${card.example?.replaceAll("*", "") ?? ""} Vänd tillbaka.` : `${card.word}. Visa svaret.`}
              onClick={() => (swiped.current ? (swiped.current = false) : flip())}
              onPointerDown={(event) => {
                swiped.current = false;
                if (!open || leaving.current) return;
                drag.current = { x: event.clientX, dx: 0 };
                event.currentTarget.setPointerCapture(event.pointerId);
              }}
              onPointerMove={(event) => {
                if (!drag.current) return;
                const dx = event.clientX - drag.current.x;
                drag.current.dx = dx;
                if (Math.abs(dx) > 8) swiped.current = true;
                if (swiped.current) {
                  top.current!.style.translate = `${dx}px 0px`;
                  top.current!.style.rotate = `${dx / 24}deg`;
                }
              }}
              onPointerUp={() => {
                const dx = drag.current?.dx ?? 0;
                drag.current = null;
                if (Math.abs(dx) > 110) return void answer(dx > 0 ? Rating.Good : Rating.Again, true);
                settle(top.current!);
              }}
              onPointerCancel={() => {
                drag.current = null;
                settle(top.current!);
              }}
            >
              <span className="inner">
                <span className="front">
                  <b>{card.word}</b>
                  <span className="blank">{!last && "Säg vad det betyder"}</span>
                  <span className="reveal">Visa svaret</span>
                </span>
                <span className={isLong(card) ? "back long" : "back"}>
                  <span>{card.word}</span>
                  <b>{card.meaning}</b>
                  <Synonyms of={card.synonyms} />
                  <BuiltOf word={card.word} />
                  {card.example && <Example text={card.example} />}
                  {card.exam && <small className="from">Kom på provet {card.exam}</small>}
                </span>
              </span>
            </button>
            {open && <Missed word={card.word} items={items} answers={answers} />}
            {open && (
              <div className="grades" role="group" aria-label="Hur gick det?">
                {GRADES.map(({ grade, name, hint }, i) => (
                  <button key={name} type="button" onClick={() => void answer(grade)}>
                    <b><kbd aria-hidden="true">{i + 1}</kbd>{name}</b>
                    <small>{hint}</small>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : queue.length ? (
        <div className="paper">
          <h2 className="big">{lapDone.length} ord klara</h2>
          <p>{right === lapDone.length ? "Du mindes alla direkt." : right ? `Du mindes ${right} direkt.` : "De var svåra, men de kommer tillbaka tills de sitter."}</p>
          <p>{queue.length} ord till ligger i dagens hög, dagens nya inräknade. Du kan ta dem nu eller senare.</p>
          <div className="go">
            <button type="button" className="main" ref={onward} onClick={() => nextLap(LAP)}>Ta {Math.min(LAP, queue.length)} till</button>
            {queue.length > LAP && <button type="button" className="quiet" onClick={() => nextLap(Infinity)}>Ta alla {queue.length}</button>}
            <a className="quiet" href="#verbal/i-dag">Klar för nu</a>
          </div>
          <ComingBack deck={deck} words={lapDone} />
        </div>
      ) : (
        <div className="paper">
          <h2 className="big">{ready ? "Dags att repetera igen" : finished.length ? (laterToday ? "Klart för nu" : "Klart för i dag") : "Inget att repetera just nu"}</h2>
          {finished.length > 0 && (
            <>
              <p>Du har gått igenom {finished.length} ord. Här ser du när de kommer tillbaka, strax innan du riskerar att glömma dem:</p>
              <ComingBack deck={deck} words={finished} />
            </>
          )}
          <p>{ready ? "Orden du missade är redo för ett nytt försök." : `Kom tillbaka ${laterToday ? "om en timme eller i morgon" : "i morgon"}. Lite varje dag ger mer än att plugga allt på en gång.`}</p>
          <div className="go">
            {ready > 0 && <button type="button" className="main" onClick={() => nextLap(LAP)}>{lapName(ready)}</button>}
            <a className={ready ? "quiet" : "main"} href="#ordtest">Gör ett ordtest</a>
          </div>
          {unseen > 0 && (
            <div className="more-words">
              <h3>Vill du ta fler nya ord?</h3>
              <div className="chips" role="group" aria-label="Antal nya ord">
                {[...new Set(MORE.map((count) => Math.min(count, unseen)))].map((count) => <button key={count} type="button" aria-label={count === 1 ? "Ta 1 nytt ord" : `Ta ${count} nya ord`} onClick={() => more(count)}>{count}</button>)}
              </div>
            </div>
          )}
        </div>
      )}
      {!card && finished.length > 0 && <Offer />}
      <p className="told" role="status">
        {last && deck[last.word] && (
          <>
            <span className="sr">{last.word} kommer tillbaka {comesBack(deck[last.word]!, now)}</span>
            <button type="button" onClick={undo}>Ångra {last.word}</button>
          </>
        )}
      </p>
      {left > started && <PacePicker words={cards} deck={deck} />}
      <p className="to-goal"><a href="#mal">Ditt mål och din provdag</a></p>
      <Why title="Varför kommer orden tillbaka?" part="repetition">Du minns bäst det du repeterar strax innan du hinner glömma det. Minns du ordet dröjer det därför längre till nästa gång. Glömmer du det kommer det tillbaka snart.</Why>
      <Wall deck={deck} words={cards} latest={last?.word} />
    </section>
  );
}

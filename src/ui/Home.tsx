import { useMemo, useRef, useState } from "react";
import type { Card } from "../core/cards.ts";
import { GAP, type MekItem } from "../core/types.ts";
import { Daily } from "./Daily.tsx";
import { calm, clamp, useScroll } from "./motion.ts";
import type { Pile } from "./pile.ts";
import { play } from "./sound.ts";
import { WordPile, type Tile } from "./WordPile.tsx";

const CHOICES = [
  { word: "plats", why: "Falla på plats betyder att allt till slut stämmer." },
  { word: "måfå", why: "På måfå betyder utan plan, men man faller inte på måfå." },
  { word: "kant", why: "Hamna på kant betyder att bli osams." },
  { word: "spel", why: "Stå på spel betyder att riskera att gå förlorad." },
];
const EXTRA = ["tradera", "koncis", "drakonisk", "vederlägga", "godtycklig", "blidka", "nitisk", "avhängig", "sirlig", "försaka"];
const RIGHT = 0;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const smooth = (t: number) => t * t * (3 - 2 * t);

function Hero({ cards }: { cards: Card[] }) {
  const track = useRef<HTMLElement>(null);
  const gap = useRef<HTMLSpanElement>(null);
  const flood = useRef<HTMLDivElement>(null);
  const pile = useRef<Pile | null>(null);
  const busy = useRef(false);
  const [placed, setPlaced] = useState<number | null>(null);
  const [message, setMessage] = useState<{ lead: string; text: string } | null>(null);

  const words = useMemo(() => {
    const extra = EXTRA.flatMap((word) => cards.find((card) => card.word === word) ?? []);
    return extra.slice(0, innerWidth >= 640 ? EXTRA.length : innerHeight >= 760 ? 5 : innerHeight >= 620 ? 2 : 0);
  }, [cards]);
  const tiles = useMemo<Tile[]>(
    () => [...CHOICES.map(({ word }) => ({ word, kind: "choice" as const })), ...words.map(({ word }) => ({ word }))],
    [words],
  );

  const attempt = async (i: number) => {
    if (busy.current || placed === i) return;
    const choice = CHOICES[i];
    const right = i === RIGHT;
    const extra = words[i - CHOICES.length];
    const text = choice?.why ?? `Ordet betyder ${extra!.meaning}.`;
    const lead = right ? "Rätt." : choice ? "Inte riktigt." : "Passar inte här.";
    const moving = pile.current;
    if (!moving) {
      setPlaced(i);
      setMessage({ lead, text });
      play(right ? "right" : "wrong");
      return;
    }
    busy.current = true;
    if (placed !== null) {
      setPlaced(null);
      moving.drop(placed);
    }
    await moving.fly(i, gap.current!.getBoundingClientRect());
    setMessage({ lead, text });
    play(right ? "right" : "wrong");
    if (right) setPlaced(i);
    else {
      await wait(520);
      moving.drop(i);
    }
    busy.current = false;
  };

  const pick = (i: number) => {
    if (i < CHOICES.length) return void attempt(i);
    const { word, meaning } = words[i - CHOICES.length]!;
    setMessage({ lead: `${word}:`, text: meaning });
  };

  const release = (i: number, x: number, y: number) => {
    const box = gap.current!.getBoundingClientRect();
    if (x > box.left - 50 && x < box.right + 50 && y > box.top - 50 && y < box.bottom + 50) void attempt(i);
  };

  // Scrolling opens the gap until it fills the window.
  useScroll(track, "pin", (progress) => {
    const layer = flood.current!;
    if (calm()) return;
    const open = smooth(clamp((progress - 0.04) / 0.7));
    layer.style.visibility = progress > 0.02 ? "visible" : "hidden";
    const box = gap.current!.getBoundingClientRect();
    const frame = layer.getBoundingClientRect();
    const side = (from: number) => `${Math.max(0, from) * (1 - open)}px`;
    layer.style.clipPath = `inset(${side(box.top - frame.top)} ${side(frame.right - box.right)} ${side(frame.bottom - box.bottom)} ${side(box.left - frame.left)} round ${16 * (1 - open)}px)`;
    layer.style.setProperty("--shown", String(clamp((progress - 0.45) / 0.3)));
  });

  const shown = placed === null ? null : tiles[placed]!.word;
  return (
    <section className="hero" ref={track}>
      <div className="stage">
        <div className="lines">
          <h1>
            Med rätt ord faller allt på{" "}
            <span className="nowrap">
              <span ref={gap} className={shown ? (placed === RIGHT ? "slot full" : "slot full miss") : "slot"}>
                {shown ?? <>{"\u200b"}<span className="sr">lucka</span></>}
              </span>
              .
            </span>
          </h1>
          <p className="answer" role="status">
            {message ? <><b>{message.lead}</b> {message.text}</> : "Dra rätt ord till luckan, eller tryck på det."}
          </p>
          <div className="go">
            <a className="main sun" href="#trana">Börja träna gratis</a>
            <a className="quiet" href="#prov">Gör ett provpass</a>
          </div>
        </div>
        <WordPile tiles={tiles} label="Ord att lägga i luckan" hidden={pile.current ? placed : null} pressed={placed} pile={pile} onPick={pick} onRelease={release} />
        <div className="flood" ref={flood}>
          <p>Rätt ord sitter.<br />Fel ord faller.</p>
        </div>
      </div>
    </section>
  );
}

const CLUE = "båda parter kunde hävda att det gav just dem rätt";

/** One real question, solved a step at a time while the visitor scrolls. */
function Solve({ item }: { item: MekItem }) {
  const track = useRef<HTMLElement>(null);
  const [step, setStep] = useState(0);
  useScroll(track, "pin", (progress) => setStep(Math.min(4, Math.floor(progress * 5))));
  const order = [1, 2, 0, 3];
  const wrong = [1, 3, 2];
  const [start, end] = item.text.split(GAP) as [string, string];
  const [before, after] = end.split(CLUE) as [string, string];
  const done = step === 4;
  const said = step === 0
    ? "Leta först efter ledtråden i texten."
    : item.options[done ? item.answer : wrong[step - 1]!]!.why;
  return (
    <section className="solve" ref={track}>
      <div className="stage">
        <h2>Så löser du en uppgift</h2>
        <p className="passage">
          {start}
          <span className={done ? "gap filled" : "gap"}>{done && item.options[item.answer]!.words[0]}</span>
          {before}<mark>{CLUE}</mark>{after}
        </p>
        <ul className="falling">
          {order.map((option) => {
            const fallen = wrong.indexOf(option) >= 0 && wrong.indexOf(option) < step;
            return (
              <li key={option} className={fallen ? "gone" : done ? "home" : ""}>{item.options[option]!.words[0]}</li>
            );
          })}
        </ul>
        <p className="said" key={step}>{said}</p>
      </div>
    </section>
  );
}

function Clock({ exams }: { exams: number }) {
  const section = useRef<HTMLElement>(null);
  const digits = useRef<HTMLSpanElement>(null);
  useScroll(section, "pass", (progress) => {
    const share = clamp((progress - 0.22) / 0.5);
    const left = Math.round(480 * (1 - share));
    digits.current!.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
    section.current!.style.setProperty("--done", String(share * 10));
  });
  return (
    <section className="race" ref={section}>
      <span className="digits" ref={digits} aria-hidden="true">8:00</span>
      <div className="ticks" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => <i key={i} style={{ "--i": i } as React.CSSProperties} />)}
      </div>
      <div className="row-text">
        <h2 className="big">Tio uppgifter på åtta minuter</h2>
        <div>
          <p>{exams} provpass med samma tempo och upplägg som det riktiga provet. Du får resultatet direkt, med en förklaring till varje svar.</p>
          <a className="main sun" href="#prov">Välj ett provpass</a>
        </div>
      </div>
    </section>
  );
}

function Words({ cards }: { cards: Card[] }) {
  const section = useRef<HTMLElement>(null);
  useScroll(section, "pass", (progress) => section.current!.style.setProperty("--p", String(progress)));
  const rows = [cards.slice(4, 15), cards.slice(40, 51), cards.slice(70, 81)];
  return (
    <section className="words" ref={section}>
      <div className="bands" aria-hidden="true">
        {rows.map((row, i) => (
          <p key={i}>{row.map(({ word }, n) => <span key={word} className={(n + i) % 4 === 1 ? "lit" : ""}>{word}</span>)}</p>
        ))}
      </div>
      <div className="row-text">
        <h2 className="big">{cards.length} ord som är värda att kunna</h2>
        <div>
          <p>Ordkorten kommer ihåg vad du kan. Ord du missar kommer tillbaka snart, de andra med längre och längre mellanrum.</p>
          <a className="main" href="#ord">Vänd första kortet</a>
        </div>
      </div>
    </section>
  );
}

export function Home({ bank, cards, exams, onAnswer }: {
  bank: MekItem[];
  cards: Card[];
  exams: number;
  onAnswer(item: MekItem, right: boolean): void;
}) {
  return (
    <>
      <Hero cards={cards} />
      <Solve item={bank.find((item) => item.text.includes(CLUE))!} />
      <section className="page"><Daily as="h2" bank={bank} onAnswer={onAnswer} /></section>
      <Clock exams={exams} />
      <Words cards={cards} />
    </>
  );
}

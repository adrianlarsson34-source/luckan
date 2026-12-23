import { useEffect, useMemo, useRef, useState } from "react";
import { cards, fromExams, total } from "virtual:front";
import { lapName } from "../core/queue.ts";
import { PARTS, PER_PART } from "../core/reading.ts";
import { GAP, type MekItem } from "../core/types.ts";
import { calm, clamp, useScroll } from "./motion.ts";
import { Agenda, useAgenda } from "./Agenda.tsx";
import { DailyWord } from "./DailyWord.tsx";
import { HomeScreen } from "./HomeScreen.tsx";
import { Row } from "./Row.tsx";
import { SignUp } from "./SignUp.tsx";
import { Example } from "./Example.tsx";
import { Reasons } from "./How.tsx";
import type { Pile } from "./pile.ts";
import { play } from "./sound.ts";
import type { Days } from "../core/days.ts";
import type { Progress } from "./store.ts";
import { WordPile, type Tile } from "./WordPile.tsx";

/** Easy sentences to warm up with. The first choice is the right one here, and is moved below. */
const SENTENCES: { before: string; after: string; choices: { word: string; why: string }[] }[] = [
  {
    before: "Med rätt ord faller allt på", after: ".",
    choices: [
      { word: "plats", why: "Falla på plats betyder att allt till slut stämmer." },
      { word: "måfå", why: "På måfå betyder utan plan, men man faller inte på måfå." },
      { word: "kant", why: "Hamna på kant betyder att bli osams." },
      { word: "spel", why: "Stå på spel betyder att riskera att gå förlorad." },
    ],
  },
  {
    before: "Övning ger", after: ".",
    choices: [
      { word: "färdighet", why: "Den som övar blir skicklig." },
      { word: "semester", why: "Ledigt får man av andra skäl." },
      { word: "kvitto", why: "Det får man i affären." },
      { word: "regn", why: "Vädret bryr sig inte om hur mycket du övar." },
    ],
  },
  {
    before: "Borta bra men hemma", after: ".",
    choices: [
      { word: "bäst", why: "Det är roligt att resa, men skönast hemma." },
      { word: "sist", why: "Ordet men visar att hemma ska vinna över borta." },
      { word: "blött", why: "Då har du nog en vattenläcka." },
      { word: "dyrt", why: "Ordet men kräver något ännu bättre än bra." },
    ],
  },
  {
    before: "Ingen rök utan", after: ".",
    choices: [
      { word: "eld", why: "Ett rykte har oftast en orsak." },
      { word: "moln", why: "Moln kan likna rök, men de orsakar den inte." },
      { word: "skor", why: "Det går utmärkt att röka fisk barfota." },
      { word: "mjölk", why: "Mjölk och rök hör inte ihop." },
    ],
  },
  {
    before: "Bättre sent än", after: ".",
    choices: [
      { word: "aldrig", why: "Hellre försenat än inte alls." },
      { word: "gratis", why: "Sent är en tid, gratis är ett pris." },
      { word: "gult", why: "En tid går inte att jämföra med en färg." },
      { word: "lagom", why: "Lagom är bra, så det behöver ingen tröst." },
    ],
  },
  {
    before: "Man lär så länge man", after: ".",
    choices: [
      { word: "lever", why: "Man blir aldrig färdiglärd. Nu är du redo för MEK." },
      { word: "sover", why: "Sömn hjälper minnet, men talesättet är längre än en natt." },
      { word: "fryser", why: "Kyla gör ingen klokare." },
      { word: "betalar", why: "Här är det gratis." },
    ],
  },
];
const PLACES = [0, 2, 1, 3, 2, 1];
const ROUNDS = SENTENCES.map(({ choices: [answer, ...others], ...sentence }, i) => {
  const right = PLACES[i]!;
  return { ...sentence, right, choices: others.toSpliced(right, 0, answer!) };
});
/** Just long enough to see the word land in the gap before the next sentence. */
const PAUSE = 450;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const smooth = (t: number) => t * t * (3 - 2 * t);

function Hero({ resume, due, today, week }: { /** Days with practice and how many there are in a row, for someone who has been here before. */ week: { active: Days; row: number } | null; resume: { href: string; text: string } | null; due: number; /** How much of today is done, for someone who has been here before. */ today: string | null }) {
  const gap = useRef<HTMLSpanElement>(null);
  const pile = useRef<Pile | null>(null);
  const busy = useRef(false);
  const [round, setRound] = useState(0);
  const { before, after, choices, right: answer } = ROUNDS[round]!;
  const [placed, setPlaced] = useState<number | null>(null);
  const [message, setMessage] = useState<{ lead: string; text: string } | null>(null);

  const words = useMemo(() => cards.slice(0, innerWidth >= 640 ? cards.length : innerHeight >= 760 ? 5 : innerHeight >= 620 ? 2 : 0), []);
  const tiles = useMemo<Tile[]>(
    () => [...choices.map(({ word }) => ({ word, kind: "choice" as const })), ...words.map(({ word }) => ({ word }))],
    [words, choices],
  );

  const attempt = async (i: number) => {
    if (busy.current || placed === i) return;
    const choice = choices[i];
    const right = i === answer;
    const extra = words[i - choices.length];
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

  useEffect(() => {
    if (placed !== answer) return;
    const timer = setTimeout(() => {
      setPlaced(null);
      setMessage(null);
      setRound((round + 1) % ROUNDS.length);
    }, PAUSE);
    return () => clearTimeout(timer);
  }, [placed, round, answer]);

  const pick = (i: number) => {
    if (i < choices.length) return void attempt(i);
    const { word, meaning } = words[i - choices.length]!;
    setMessage({ lead: `${word}:`, text: meaning });
  };

  const release = (i: number, x: number, y: number) => {
    const box = gap.current!.getBoundingClientRect();
    if (x > box.left - 50 && x < box.right + 50 && y > box.top - 50 && y < box.bottom + 50) void attempt(i);
  };

  const shown = placed === null ? null : tiles[placed]!.word;
  return (
    <section className="hero">
      <div className="stage">
        <div className={week ? "lines back-again" : "lines"}>
          {week && <Row {...week} />}
          <h1>
            {before}{" "}
            <span className="nowrap">
              <span ref={gap} className={shown ? (placed === answer ? "slot full" : "slot full miss") : "slot"}>
                {shown ?? <>{"\u200b"}<span className="sr">lucka</span></>}
              </span>
              {after}
            </span>
          </h1>
          <p className="answer" role="status">
            {message ? <><b>{message.lead}</b> {message.text}</> : round ? <><b>Rätt.</b> Vilket ord passar nu?</> : resume ? <a className="resume" href={resume.href}>{resume.text}</a> : today ? <>Välkommen tillbaka. <a className="resume" href="#start/i-dag">{today}</a></> : "Öva gratis till högskoleprovet, utan konto. Tryck på ordet som passar, eller börja här:"}
          </p>
          <div className="go">
            {due > 0 && <a className="start sun" href="#ordkort"><b>{lapName(due)}</b><small>Repetera det du har lärt dig</small></a>}
            <a className={due ? "start" : "start sun"} href="#trana"><b>Öva MEK</b><small>Fyll luckor i texter</small></a>
            {!due && <a className="start" href="#ordkort"><b>Öva ord</b><small>Lär dig svåra ord</small></a>}
          </div>
        </div>
        <WordPile key={round} tiles={tiles} label="Ord att lägga i luckan" hidden={pile.current ? placed : null} pressed={placed} pile={pile} onPick={pick} onRelease={release} />
      </div>
    </section>
  );
}

/** A small gap that opens to the full width as it is scrolled up the window. The page never stops for it. */
function Opening() {
  const band = useRef<HTMLElement>(null);
  const flood = useRef<HTMLDivElement>(null);
  useScroll(band, (progress) => {
    if (calm()) return;
    const layer = flood.current!;
    const open = smooth(clamp((progress - 0.2) / 0.28));
    const { width, height } = band.current!.getBoundingClientRect();
    const side = Math.max(0, (width - 150) / 2) * (1 - open);
    const edge = Math.max(0, (height - 76) / 2) * (1 - open);
    layer.style.clipPath = `inset(${edge}px ${side}px round ${16 * (1 - open)}px)`;
    layer.style.setProperty("--shown", String(clamp((open - 0.5) / 0.4)));
  });
  return (
    <section className="opening" ref={band}>
      <div className="flood" ref={flood}>
        <p>Rätt ord sitter.<br />Fel ord faller.</p>
      </div>
    </section>
  );
}

const LAST_STEP = 4;
const CLUE = "båda parter kunde hävda att det gav just dem rätt";

/** One real question, solved a step at a time while it is in view. */
function Solve({ item }: { item: MekItem }) {
  const section = useRef<HTMLElement>(null);
  const [step, setStep] = useState(() => (calm() ? LAST_STEP : 0));
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setSeen(entry!.isIntersecting), { threshold: 0.4 });
    observer.observe(section.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!seen || step === LAST_STEP) return;
    const timer = setTimeout(() => setStep(step + 1), 2600);
    return () => clearTimeout(timer);
  }, [seen, step]);
  const order = [1, 2, 0, 3];
  const wrong = [1, 3, 2];
  const [start, end] = item.text.split(GAP) as [string, string];
  const [before, after] = end.split(CLUE) as [string, string];
  const done = step === LAST_STEP;
  const said = step === 0
    ? "Leta först efter ledtråden i texten."
    : item.options[done ? item.answer : wrong[step - 1]!]!.why;
  return (
    <section className="solve" ref={section}>
        <h2>Så löser du en MEK-uppgift</h2>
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
        <div className="go">
          <a className="main" href="#trana">Prova själv</a>
          {done && !calm() && <button type="button" className="quiet" onClick={() => setStep(0)}>Visa igen</button>}
        </div>
    </section>
  );
}

const SHOWN = cards.filter(({ word }) => ["tradera", "godtycklig", "avhängig"].includes(word));
/** How long the front, the back and the chosen answer are shown. */
const TURNS = [2200, 3200, 1500];
const TOLD = ["Säg först vad ordet betyder.", "Vänd kortet och se om du hade rätt.", "Du mindes ordet, så det dröjer längre till nästa gång."];

/** Word cards that turn by themselves while they are in view. */
function Learn() {
  const section = useRef<HTMLElement>(null);
  const [at, setAt] = useState(() => (calm() ? 1 : 0));
  const [seen, setSeen] = useState(false);
  const card = SHOWN[Math.floor(at / TURNS.length) % SHOWN.length]!;
  const turn = at % TURNS.length;
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setSeen(entry!.isIntersecting), { threshold: 0.4 });
    observer.observe(section.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!seen || calm()) return;
    const timer = setTimeout(() => setAt(at + 1), TURNS[turn]);
    return () => clearTimeout(timer);
  }, [seen, at, turn]);
  return (
    <section className="band learn" ref={section}>
      <div className="tell">
        <h2>Lär dig svåra ord</h2>
        <p className="big">{total.toLocaleString("sv-SE")} ord. {fromExams.toLocaleString("sv-SE")} av dem har kommit på riktiga prov.</p>
        <p className="said" key={turn}>{TOLD[turn]}</p>
        <div className="go"><a className="main" href="#ordkort">Öva med ordkort</a><a className="quiet" href="#ordtest">Gör ett ordtest</a></div>
      </div>
      <a className="stack" href="#ordkort" aria-label="Öva med ordkort">
        <span className="sheet" style={{ rotate: "4deg" }} />
        <span className="sheet" style={{ rotate: "2deg" }} />
        <span key={card.word} className={turn ? "flip open" : "flip"}>
          <span className="inner">
            <span className="front"><b>{card.word}</b><span className="blank" /><span className="reveal">Visa svaret</span></span>
            <span className="back"><span>{card.word}</span><b>{card.meaning}</b>{card.example && <Example text={card.example} />}</span>
          </span>
          {turn > 0 && (
            <span className="grades">
              {["Minns inte", "Svårt", "Minns", "Lätt"].map((name) => <span key={name} className={turn === 2 && name === "Minns" ? "picked" : undefined}><b>{name}</b></span>)}
            </span>
          )}
        </span>
      </a>
    </section>
  );
}

/** What a whole test holds, in the order of the exam. */
function WholeTest() {
  return (
    <section className="band whole">
      <div className="tell">
        <h2>Gör ett helt provpass</h2>
        <p className="big">40 uppgifter på 55 minuter, i samma ordning som på riktiga provet.</p>
        <p className="said">Efteråt ser du vad det motsvarar i normerad poäng, och varför varje svar är rätt. Ny på provet? <a href="#provguide">Läs provguiden</a></p>
        <div className="go"><a className="main" href="#helprov">Välj ett provpass</a><a className="quiet" href="#lasa">Öva bara läsning</a></div>
      </div>
      <ol className="plan-parts">
        {PARTS.map(({ id, name, minutes }) => (
          <li key={id} style={{ flexGrow: minutes }}><b>{name}</b><span>{PER_PART} uppgifter, {minutes} min</span></li>
        ))}
      </ol>
    </section>
  );
}

/** An example of how a match can end: which of the twenty questions each player got right. */
const MATCH = [
  { name: "Du", right: [1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1] },
  { name: "Kompis", right: [1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1] },
];

/** The challenge between friends. The squares fill in once, when the section comes into view. */
function Compete() {
  const section = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(calm);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => entry!.isIntersecting && setSeen(true), { threshold: 0.4 });
    observer.observe(section.current!);
    return () => observer.disconnect();
  }, []);
  return (
    <section className={seen ? "band compete seen" : "band compete"} ref={section}>
      <div className="tell">
        <h2>Tävla mot en kompis</h2>
        <p className="big">Tio ord och tio MEK. Samma frågor och samma tid.</p>
        <p className="said">Spela först själv och skicka sedan länken. Ingen behöver logga in.</p>
        <div className="go"><a className="main sun" href="#tavla">Skapa en utmaning</a></div>
      </div>
      <div className="match" role="img" aria-label="Exempel: du får 16 rätt och din kompis 15 av 20">
        {MATCH.map(({ name, right }) => (
          <div key={name}>
            <p><span>{name}</span> <b>{right.filter(Boolean).length}</b></p>
            <div>{right.map((ok, i) => <i key={i} className={ok ? "ok" : ""} style={{ transitionDelay: `${i * 70}ms` }} />)}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function Home({ bank, progress, resume, due }: { progress: Progress; bank: MekItem[]; resume: { href: string; text: string } | null; /** Words to repeat today. */ due: number }) {
  const agenda = useAgenda(progress);
  const today = agenda && (agenda.left ? `I dag: ${agenda.tasks.length - agenda.left} av ${agenda.tasks.length} klara` : "Allt klart för i dag");
  return (
    <>
      <Hero resume={resume} due={due} today={today} week={agenda} />
      {agenda && <Agenda {...agenda} />}
      <DailyWord />
      {agenda && <HomeScreen />}
      <SignUp />
      <Opening />
      <Solve item={bank.find((item) => item.text.includes(CLUE))!} />
      <Learn />
      <WholeTest />
      <Compete />
      <Reasons />
    </>
  );
}

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { total } from "virtual:front";
import { daysLeft, midnight } from "../core/exams.ts";
import { inOrder, statusOf, type Deck } from "../core/memory.ts";
import { decimal } from "../core/scale.ts";
import { GAP, type MekItem } from "../core/types.ts";
import type { Word } from "../core/words.ts";
import { CountDown, useAgenda, Week, type Agenda } from "./Agenda.tsx";
import { startBeads, type Beads } from "./beads.ts";
import { DailyWord } from "./DailyWord.tsx";
import { useExam, useGoal } from "./ExamDay.tsx";
import { HomeScreen } from "./HomeScreen.tsx";
import { Intro } from "./Intro.tsx";
import { Leaders } from "./Leaders.tsx";
import { clamp } from "./motion.ts";
import { CONTACT } from "./share.ts";
import { Percent } from "./Percent.tsx";
import { play } from "./sound.ts";
import { INTRO_KEY, isDeck, MEMORY_KEY, useStored, type Progress } from "./store.ts";
import { LOGIN, SYNC, useAccount } from "./sync.ts";
import type { Theme } from "./theme.ts";
import { loadWords } from "./words.tsx";
import "./home.css";

const number = (value: number) => value.toLocaleString("sv-SE");

/** The words of the globe, those the visitor knows first, so that it fills from one side. */
function useGlobe(beads: Beads | null, target: number) {
  const [deck] = useStored<Deck>(MEMORY_KEY, {}, isDeck);
  const [words, setWords] = useState<readonly Word[] | null>(null);
  const [tip, setTip] = useState<{ word: Word; x: number; y: number } | null>(null);
  const asked = useRef(false);
  const grip = useRef<{ x: number; y: number } | null>(null);
  const fetch = () => {
    if (asked.current) return;
    asked.current = true;
    void loadWords().then((list) => list && setWords(inOrder(list)));
  };
  // The list is large, so it is only fetched for those who have words of their own to show, or who point at the globe.
  useEffect(() => {
    if (Object.keys(deck).length) fetch();
  }, []);
  const isKnown = (word: string) => ["known", "learned"].includes(statusOf(deck[word]));
  const sorted = useMemo(() => words?.toSorted((a, b) => Number(isKnown(b.word)) - Number(isKnown(a.word))), [words, deck]);
  // Until the list is here the words are counted from what is saved.
  const all = words?.map(({ word }) => word) ?? Object.keys(deck);
  const known = all.filter(isKnown).length;
  const started = all.filter((word) => deck[word]).length - known;
  useEffect(() => beads?.show(target, Math.min(target, known)), [beads, target, known]);
  useEffect(() => {
    const hide = () => setTip(null);
    addEventListener("scroll", hide, { passive: true });
    return () => removeEventListener("scroll", hide);
  }, []);
  const point = ({ clientX: x, clientY: y }: PointerEvent) => {
    fetch();
    const word = sorted?.[beads?.at(x, y) ?? -1];
    setTip(word ? { word, x, y } : null);
  };
  const hands = {
    onPointerDown(event: PointerEvent) {
      event.currentTarget.setPointerCapture(event.pointerId);
      grip.current = { x: event.clientX, y: event.clientY };
      point(event);
    },
    onPointerMove(event: PointerEvent) {
      const from = grip.current;
      if (!from) return point(event);
      if (event.clientX === from.x && event.clientY === from.y) return;
      setTip(null);
      beads?.spin(event.clientX - from.x, event.clientY - from.y);
      grip.current = { x: event.clientX, y: event.clientY };
    },
    onPointerUp() { grip.current = null; },
    onPointerCancel() { grip.current = null; },
    onPointerLeave(event: PointerEvent) { if (event.pointerType !== "touch") setTip(null); },
  };
  return { tip, hands, known, started };
}

/** The top: what the site is, or how it is going, beside the globe. */
function Top({ agenda, resume, beads }: { agenda: Agenda; resume: { href: string; text: string } | null; beads: Beads | null }) {
  const { fresh, active, row, longest, practised, tasks } = agenda;
  const { level, aim, target } = useGoal(total);
  const account = useAccount();
  const { tip, hands, known, started } = useGlobe(beads, target);
  const share = Math.min(100, (100 * known) / target);
  const next = tasks.find(({ done }) => !done);
  return (
    <section className="globe-top wrap">
      <div className="two">
        <div>
          {fresh ? (
            <>
              <p className="what">Ord, meningskomplettering och läsning. Matten är på väg.</p>
              <h1>Öva gratis till högskoleprovet.</h1>
              <p className="lead">Varje kula är ett ord att lära sig. När du kan ordet blir kulan orange.</p>
              <div className="go">
                <a className="main" href="#trana">Börja öva</a>
                <a className="quiet" href="#ordkort">Öva ord</a>
              </div>
              {SYNC && !account && <p className="have">Har du redan ett konto? <a href={LOGIN}>Logga in</a></p>}
            </>
          ) : (
            <>
              <p className="what">{practised ? "Du har övat i dag." : row ? `Öva i dag, så blir det ${row + 1}.` : longest > 1 ? `Din längsta svit är ${longest} dagar.` : "Roligt att se dig igen."}</p>
              <h1>{row ? `${row} ${row === 1 ? "dag" : "dagar"} i rad.` : "Börja om i dag."}</h1>
              <Week active={active} />
              <div className="go">
                {resume ? <a className="main" href={resume.href}>{resume.text}</a> : <a className="main" href={next?.href ?? "#ordkort"}>{next?.name ?? "Fortsätt öva"}</a>}
                <a className="quiet" href="#verbal/i-dag">Dagens mål</a>
              </div>
            </>
          )}
        </div>
        <div className="globe-side">
          <div className="slot" data-beads="globe" {...hands} />
          <div className="filled">
            <b>{share.toLocaleString("sv-SE", { maximumFractionDigits: share < 10 ? 1 : 0 })} %</b>
            <p>
              Du kan {number(known)} av {number(target)} ord{known > 0 && ", de orange kulorna"}.{started > 0 && ` ${number(started)} till är på gång.`}
              <a href="#mal">{level ? `Ändra ditt mål, ${decimal(aim)}` : "Ställ in ditt mål"}</a>
            </p>
          </div>
        </div>
      </div>
      {tip && (
        <div className="bead-tip" role="status" style={{ left: clamp(tip.x + 22, 8, innerWidth - 288), top: Math.max(84, tip.y - 110) }}>
          <b>{tip.word.word}</b>
          <span>{tip.word.meaning}</span>
          {tip.word.synonyms?.length ? <span>Liknande ord: {tip.word.synonyms.slice(0, 3).join(", ")}</span> : null}
        </div>
      )}
    </section>
  );
}

/** The question that a new visitor can try at once. It is not counted among the answers. */
const TRY = "b402";

/** One question. The question mark turns into a tick when it is solved. */
function Try({ item, beads }: { item: MekItem; beads: Beads | null }) {
  const [picks, setPicks] = useState<readonly number[]>([]);
  const picture = useRef<HTMLDivElement>(null);
  const [before, after] = item.text.split(GAP) as [string, string];
  const solved = picks.includes(item.answer);
  const latest = picks.at(-1);
  useEffect(() => {
    if (solved) beads?.refresh();
  }, [solved]);
  return (
    <section className="tall wrap" id="prova">
      <div className="two">
        <div className="slot" ref={picture} data-beads="text" data-text={solved ? "✓" : "?"} data-dim=""><span className="plain-text" aria-hidden="true">{solved ? "✓" : "?"}</span></div>
        <div>
          <h2>Prova en uppgift</h2>
          <p className="try-text">{before}<span className={solved ? "gap filled" : "gap"}>{solved ? item.options[item.answer]!.words[0] : <span className="sr">lucka</span>}</span>{after}</p>
          <div className="try-options">
            {item.options.map(({ words }, i) => (
              <button
                key={i} type="button" className={!picks.includes(i) ? undefined : i === item.answer ? "yes" : "no"} disabled={solved && i !== item.answer}
                onClick={(event) => {
                  if (solved) return;
                  if (i === item.answer) beads?.spread(picture.current!, event.currentTarget);
                  play(i === item.answer ? "right" : "wrong");
                  setPicks([...picks, i]);
                }}
              >{words[0]}</button>
            ))}
          </div>
          <p className="because-line" role="status">{latest === undefined ? "Välj ordet som passar i luckan. Du får veta varför." : `${solved ? "Rätt! " : ""}${item.options[latest]!.why}`}</p>
          {solved && <a className="main" href="#trana">Fler uppgifter</a>}
        </div>
      </div>
    </section>
  );
}

/** What the site stands for. */
function Free() {
  return (
    <section className="tall wrap" id="gratis">
      <div className="two turned">
        <div>
          <h2>Utbildning ska inte vara en klassfråga</h2>
          <p className="lead">Därför vill vi göra den allra bästa övningssidan för högskoleprovet, och den ska vara gratis.</p>
          <ol className="three">
            <li><h3>Allt är gratis</h3><p>Ord, meningskomplettering, läsning och hela provpass. Ingen låst del och ingen provperiod.</p></li>
            <li><h3>Varje svar förklaras</h3><p>Du får veta varför det rätta ordet passar, och varför de andra inte gör det.</p></li>
            <li><h3>Saknar du något?</h3><p>Mejla <a href={`mailto:${CONTACT}`}>{CONTACT}</a> och berätta vad du vill ha, så försöker vi bygga det.</p></li>
          </ol>
        </div>
        <div className="slot" data-beads="text" data-text="0 kr"><span className="plain-text" aria-hidden="true">0 kr</span></div>
      </div>
    </section>
  );
}

/** The days left, and the word of the day where the menu has no room for it. */
function Daily() {
  const { day } = useExam();
  const left = day ? daysLeft(midnight(day), Date.now()).days : 0;
  return (
    <section className="tall wrap day">
      <div className="two">
        {left > 0 && (
          <div className="until">
            <div className="slot" data-beads="text" data-text={left}><span className="plain-text" aria-hidden="true">{left}</span></div>
            <CountDown />
          </div>
        )}
        <DailyWord />
      </div>
    </section>
  );
}

function Page({ bank, progress, resume, theme, from }: { bank: MekItem[]; progress: Progress; resume: { href: string; text: string } | null; theme: Theme; from: DOMRect | null }) {
  const agenda = useAgenda(progress);
  /** The page keeps its order even if the visitor becomes a returning one while it is open. */
  const [fresh] = useState(agenda.fresh);
  const canvas = useRef<HTMLCanvasElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const [beads, setBeads] = useState<Beads | null>(null);
  const [plain, setPlain] = useState(false);
  useEffect(() => {
    const made = startBeads(canvas.current!, page.current!, total, from);
    setBeads(made);
    setPlain(!made);
    return () => made?.stop();
  }, []);
  useEffect(() => beads?.theme(theme), [beads, theme]);
  const item = useMemo(() => bank.find(({ id }) => id === TRY)!, [bank]);
  return (
    <div ref={page} className={`home${plain ? " no-beads" : ""}${from ? " arriving" : ""}`}>
      <canvas ref={canvas} className="beads" aria-hidden="true" />
      <Top agenda={agenda} resume={resume} beads={beads} />
      <Free />
      <Daily />
      {fresh && <Try item={item} beads={beads} />}
      <Percent beads={beads} />
      {SYNC && <Leaders onChange={beads?.refresh} />}
      {!fresh && <HomeScreen />}
      <section className="ending wrap">
        <p className="huge" data-beads="text" data-text="Axiom"><span className="plain-text">Axiom</span></p>
        <p className="lead">Ett axiom är något man utgår från. Vårt är att utbildning inte ska vara en klassfråga.</p>
        <a className="main" href={fresh ? "#trana" : "#ordkort"}>Börja öva</a>
      </section>
    </div>
  );
}

export function Home({ bank, progress, resume, theme }: { progress: Progress; bank: MekItem[]; resume: { href: string; text: string } | null; theme: Theme }) {
  const { fresh } = useAgenda(progress);
  const { setGoal } = useGoal(total);
  const [welcomed, setWelcomed] = useStored(INTRO_KEY, false);
  const [from, setFrom] = useState<DOMRect | null>(null);
  if (fresh && !welcomed) {
    return (
      <Intro done={(level, box) => {
        if (level) setGoal({ level, words: 0 });
        setFrom(box);
        setWelcomed(true);
      }} />
    );
  }
  return <Page bank={bank} progress={progress} resume={resume} theme={theme} from={from} />;
}

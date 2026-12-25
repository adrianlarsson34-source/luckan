import { Suspense, useEffect, useState, type ReactNode } from "react";
import { QUANT, QUANT_SETS } from "../core/quant.ts";
import type { WordResults } from "../core/words.ts";
import { later } from "./later.tsx";
import { Loading } from "./Loading.tsx";
import { QUANT_PARTS, Ways } from "./Menu.tsx";
import { QUANT_RESULTS_KEY } from "./run.ts";
import { isWordResults, useStored } from "./store.ts";

const QuantSetup = later(() => import("./QuantSetup.tsx"));

/** What each part is like, and what is worth knowing before the first task. */
const ABOUT: Record<string, { text: string; advice: string }> = {
  xyz: { text: "Räkning, algebra, geometri, funktioner och statistik. Fyra svarsförslag, varav ett är rätt.", advice: "Kör du fast kan du sätta in svarsförslagen i uppgiften. Det går ofta fortare än att räkna från början." },
  kva: { text: "Du jämför två kvantiteter. Svarsförslagen är alltid desamma.", advice: "Pröva med några olika tal, även noll, negativa tal och bråk. Får du olika svar är informationen otillräcklig." },
  nog: { text: "Du får en fråga och två påståenden, och ska avgöra vilka av dem som räcker för att svara.", advice: "Du behöver inte räkna ut svaret. Titta först på (1) för sig och sedan på (2) för sig, innan du lägger ihop dem." },
  dtk: { text: "Du läser av diagram, tabeller och kartor och räknar på det du ser. Tre frågor hör till varje uppslag.", advice: "Läs rubriken, axlarna och enheterna först. Avrunda sedan, för förslagen ligger långt ifrån varandra." },
};
/** Bars in the small picture of DTK. */
const HEIGHTS = [56, 70, 42, 84, 28];

const ART: Record<string, ReactNode> = {
  xyz: <p>3<em>x</em> + 5 = 20</p>,
  kva: <p className="art-pair"><b>I</b><em>?</em><b>II</b></p>,
  nog: <p className="art-pair"><b>(1)</b><em>+</em><b>(2)</b></p>,
  dtk: <p className="art-bars">{HEIGHTS.map((height) => <i key={height} style={{ height: `${height}px` }} />)}</p>,
};

/** How the tasks in each part have gone. Their ids start with the name of the part. */
function useQuantResults() {
  const [results] = useStored<WordResults>(QUANT_RESULTS_KEY, {}, isWordResults);
  return (part: string) => {
    const own = Object.entries(results).filter(([id]) => id.startsWith(part)).map(([, { last }]) => last);
    return { done: own.length, right: own.filter(Boolean).length, all: QUANT.find(({ id }) => id === part)!.count * QUANT_SETS };
  };
}

/** One part: what it is like, how it has gone, and the choices before a round. */
function OnePart({ at }: { at: number }) {
  const { id, title, text } = QUANT_PARTS[at]!;
  const { count, minutes } = QUANT[at]!;
  const { done, right, all } = useQuantResults()(id);
  const next = QUANT_PARTS[(at + 1) % QUANT_PARTS.length]!;
  return (
    <section className="page">
      <h1>{title}</h1>
      <p className="lead"><b>{text}.</b> {ABOUT[id]!.text} På provet: {count} uppgifter på ungefär {minutes} minuter.</p>
      {done > 0 && <p><b>{done} av {all} uppgifter gjorda, {right} rätt.</b></p>}
      <Suspense fallback={<Loading />}><QuantSetup key={id} part={QUANT[at]!.id} /></Suspense>
      <p className="quant-more"><b>Så tar du dig an {title}.</b> {ABOUT[id]!.advice}</p>
      <div className="go">
        <a className="quiet" href={next.href}>Till {next.title}</a>
        <a className="quiet" href="#kvant">Alla delprov</a>
      </div>
    </section>
  );
}

const opened = () => QUANT_PARTS.findIndex(({ id }) => id === location.hash.split("/")[1]);

/** The quantitative part, built like the verbal one. */
export function Quant() {
  const [at, setAt] = useState(opened);
  const results = useQuantResults();
  useEffect(() => {
    const follow = () => setAt(opened());
    addEventListener("hashchange", follow);
    return () => removeEventListener("hashchange", follow);
  }, []);
  if (at >= 0) return <OnePart key={at} at={at} />;
  return (
    <section className="page">
      <h1>Kvantitativa delen</h1>
      <Ways ways={QUANT_PARTS.map(({ id, title, href, text }, i) => {
        const { done, right, all } = results(id);
        return { title, href, to: href, art: ART[id], text: `${text}.`, action: `Öva ${title}`, more: [`Provet: ${QUANT[i]!.count} uppgifter, ${QUANT[i]!.minutes} min`, done ? `${done} av ${all} gjorda, ${right} rätt` : `${all} uppgifter att öva på`] };
      })} />
      <div className="whole-pass">
        <div><h2>Helt provpass</h2><p>Allt på en gång, som på provdagen. 40 uppgifter på 55 minuter.</p></div>
        <a className="main" href="#kvantpass">Välj provpass</a>
        <a className="quiet" href="#provpass">Gamla högskoleprov</a>
      </div>
      <p className="quant-more">Alla {QUANT_SETS * 40} uppgifter är våra egna, skrivna av AI i provets stil. Varje svar är dessutom kontrollerat av ett datorprogram. De har inte prövats på riktiga provdeltagare, så hur svåra de är har vi själva bedömt. Hittar du ett fel vill vi gärna veta det.</p>
    </section>
  );
}

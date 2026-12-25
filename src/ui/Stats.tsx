import { lazy, Suspense, useEffect, useState } from "react";
import { gapCount } from "../core/exam.ts";
import type { Deck } from "../core/memory.ts";
import { KINDS, QUANT_KINDS, VERBAL_KINDS, type Kind } from "../core/history.ts";
import type { QuantId } from "../core/quant.ts";
import { decimal, estimate, estimateTogether, QUANTITATIVE, QUESTIONS, VERBAL } from "../core/scale.ts";
import type { MekItem } from "../core/types.ts";
import { glossaryOf, type Word, type WordResults } from "../core/words.ts";
import { Bars } from "./Bars.tsx";
import { Confirm } from "./Confirm.tsx";
import { downloadCopy } from "./download.ts";
import { number } from "./format.tsx";
import { Compared } from "./Overview.tsx";
import { KIND } from "./kinds.ts";
import { rangeText, Scale } from "./Scale.tsx";
import { isPassResults, PASS_RESULTS_KEY, QUANT_PASS_RESULTS_KEY, QUANT_RESULTS_KEY, READING_RESULTS_KEY, sum, type PassResult } from "./run.ts";
import { ENOUGH, firstTries, forget, isDeck, MEMORY_KEY, restore, useStored, WORD_RESULTS_KEY, WORD_ROUND_KEY, type Progress, type Tries } from "./store.ts";
import { SYNC, useAccount } from "./sync.ts";
import { useTries } from "./tries.ts";
import { Forecast } from "./Forecast.tsx";
import { Missed } from "./Missed.tsx";
import { Weekly } from "./Weekly.tsx";
import { Why } from "./Why.tsx";
import { WordStats } from "./WordStats.tsx";

const loadReading = () => import("./ReadingStats.tsx").catch(() => ({ default: () => <></> }));
const ReadingStats = lazy(loadReading);
const loadQuant = () => import("./QuantStats.tsx").catch(() => ({ default: () => <></> }));
const QuantStats = lazy(loadQuant);

type HalfId = "verbal" | "kvant";
/** What is shown: the whole exam, one half of it or one subtest. */
type Part = "hela" | HalfId | Kind;
const PARTS: readonly string[] = ["hela", "verbal", "kvant", ...KINDS];
const HALVES = {
  verbal: { name: "verbala delen", kinds: VERBAL_KINDS, norm: VERBAL, passes: PASS_RESULTS_KEY, href: "#helprov", home: "#verbal" },
  kvant: { name: "kvantitativa delen", kinds: QUANT_KINDS, norm: QUANTITATIVE, passes: QUANT_PASS_RESULTS_KEY, href: "#kvantpass", home: "#kvant" },
} as const;
const isQuant = (part: Part): part is QuantId => (QUANT_KINDS as readonly string[]).includes(part);
const list = new Intl.ListFormat("sv");
const enough = ({ total }: Tries) => total >= ENOUGH;

/** The estimated scaled score for one subtest, or what is missing before it can be shown. */
function Level({ name, tries, unit, one, href, start, norm = VERBAL }: { name: string; tries: Tries; unit: string; one: string; href: string; /** What the button says. */ start: string; norm?: typeof VERBAL | typeof QUANTITATIVE }) {
  const guess = enough(tries) ? estimate(tries.right, tries.total, norm) : null;
  return (
    <div className="level">
      {guess ? (
        <>
          <strong><small>ca </small>{decimal(guess.score)}</strong>
          <p><b>Din nivå på {name}, i uppskattad normerad poäng.</b> Du hade rätt på {tries.right} av {tries.total} {unit} första gången du såg dem.{rangeText(guess, " och krymper oftast ju fler du gör")}</p>
        </>
      ) : (
        <>
          <p><b>Svara på {ENOUGH - tries.total} {ENOUGH - tries.total === 1 ? one : unit} till</b> så visas din nivå på {name} i normerad poäng.</p>
          <a className="main" href={href}>{start}</a>
        </>
      )}
    </div>
  );
}

/** Asks once more before anything is deleted. */
const Reset = ({ what, question, onReset }: { what: string; /** What else the visitor should know before saying yes. */ question?: string; onReset(): void }) => (
  <div className="go"><Confirm className="quiet" label={`Nollställ ${what}`} sure={`Ja, radera ${what}`} keep="Behåll" question={question} onConfirm={onReset} /></div>
);

/** Everything is kept in this browser only, so the visitor can take a copy along. */
function Copy() {
  const [told, setTold] = useState("");
  const keep = () => {
    downloadCopy();
    setTold("Kopian är sparad som axiom.json.");
  };
  return (
    <div className="copy">
      <h2>Flytta eller spara din statistik</h2>
      <p>Den finns bara i den här webbläsaren. Spara en kopia om du ska byta telefon eller dator, och läs in den där.</p>
      <div className="go">
        <button type="button" className="quiet" onClick={keep}>Spara en kopia</button>
        <label className="quiet">
          Läs in en kopia
          <input type="file" accept=".json,application/json" className="sr" onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) setTold(restore(await file.text()) ? "Kopian är inläst. Det du redan hade övat här finns kvar." : "Filen är inte en kopia från Axiom.");
          }} />
        </label>
      </div>
      <p role="status">{told}</p>
    </div>
  );
}

/** Where the statistics are, when they are also kept on the server. */
function Kept() {
  const account = useAccount();
  return (
    <div className="copy">
      <h2>Allt sparas automatiskt</h2>
      {account ? <p>Du är inloggad som {account}, så samma statistik finns på alla enheter där du loggar in.</p> : (
        <>
          <p>Du kan stänga sidan och fortsätta en annan dag. Vill du fortsätta på en annan mobil eller dator kan du skapa ett konto.</p>
          <div className="go"><a className="quiet" href="#konto">Fortsätt på en annan enhet</a></div>
        </>
      )}
    </div>
  );
}

/** The passes that have been done, the latest first. */
function Passes({ from, href }: { from: string; href: string }) {
  const [passes] = useStored<PassResult[]>(from, [], isPassResults);
  return (
    <div className="paper">
      <h2>Hela provpass</h2>
      {passes.length ? (
        <ul className="exams">
          {passes.slice(-8).reverse().map(({ pass, right, at }) => (
            <li key={at}>
              <span>Provpass {pass}, {new Date(at).toLocaleDateString("sv-SE", { day: "numeric", month: "short" })}</span>
              <strong>{sum(right)} av 40</strong>
            </li>
          ))}
        </ul>
      ) : <p>Du har inte gjort något helt provpass än.</p>}
      <a className="main" href={href}>Gör ett helt provpass</a>
    </div>
  );
}

/** The estimated score for one half of the exam, or null with too few answers. */
function halfGuess(tries: Record<Kind, Tries>, half: HalfId) {
  const counted = HALVES[half].kinds.filter((kind) => enough(tries[kind]));
  return counted.length > 1 ? estimateTogether(counted.map((kind) => ({ ...tries[kind], size: QUESTIONS[kind] })), HALVES[half].norm) : null;
}

function Half({ half, tries }: { half: HalfId; tries: Record<Kind, Tries> }) {
  const { kinds, norm, name, passes, href, home } = HALVES[half];
  const guess = halfGuess(tries, half);
  const names = (some: boolean) => list.format(kinds.filter((kind) => enough(tries[kind]) === some).map((kind) => KIND[kind].spoken));
  return (
    <>
      <div className="level">
        {guess ? (
          <>
            <strong><small>ca </small>{decimal(guess.score)}</strong>
            <p><b>Din nivå på {name}, i uppskattad normerad poäng.</b> Räknat på {names(true)}{names(false) && `, som om ${names(false)} gick lika bra`}.{rangeText(guess)} Tabellen är från {norm.name}.</p>
          </>
        ) : (
          <>
            <p><b>Här visas din nivå på hela {name}</b> när du har svarat på minst {ENOUGH} frågor i två av delproven.</p>
            <a className="main" href={home}>Välj ett delprov</a>
          </>
        )}
      </div>
      <Forecast quant={half === "kvant"} />
      <Passes from={passes} href={href} />
      <Scale quant={half === "kvant"} />
    </>
  );
}

/** The whole exam: the score is the mean of the two halves, as on the real one. */
function Whole({ tries, show }: { tries: Record<Kind, Tries>; show(kind: Kind): void }) {
  const [verbal, kvant] = [halfGuess(tries, "verbal"), halfGuess(tries, "kvant")];
  const missing = verbal ? HALVES.kvant : HALVES.verbal;
  return (
    <>
      <div className="level">
        {verbal && kvant ? (
          <>
            <strong><small>ca </small>{((verbal.score + kvant.score) / 2).toFixed(2).replace(".", ",")}</strong>
            <p><b>Din nivå på hela högskoleprovet, i uppskattad normerad poäng.</b> Det är medelvärdet av verbala delen, {decimal(verbal.score)}, och kvantitativa delen, {decimal(kvant.score)}. Så räknas det på provet också.</p>
          </>
        ) : (
          <>
            <p><b>Här visas din nivå på hela högskoleprovet</b> när du har svarat på minst {ENOUGH} frågor i två verbala och två kvantitativa delprov.{(verbal || kvant) && ` Nu saknas bara ${missing.name}.`}</p>
            {(verbal || kvant) && <a className="main" href={missing.home}>Öva på {missing.name}</a>}
          </>
        )}
      </div>
      <Compared tries={tries} show={show} />
      <Weekly />
    </>
  );
}

export function Stats({ progress, items, words, practise, reset }: {
  progress: Progress;
  items: MekItem[];
  words: Word[];
  practise(items: MekItem[]): void;
  reset(): void;
}) {
  const [part, setPart] = useStored<Part>("luckan.part", "hela", (saved) => PARTS.includes(saved));
  const [deck, setDeck] = useStored<Deck>(MEMORY_KEY, {}, isDeck);
  const [results, setResults] = useStored<WordResults>(WORD_RESULTS_KEY, {});
  const [reading, setReading] = useStored<WordResults>(READING_RESULTS_KEY, {});
  const [quant, setQuant] = useStored<WordResults>(QUANT_RESULTS_KEY, {});
  // Fetched ahead, so that the tabs with texts and tasks open at once.
  useEffect(() => { void loadReading(); void loadQuant(); }, []);
  const { tries } = useTries(progress);
  const half = part === "hela" ? null : isQuant(part) || part === "kvant" ? "kvant" : "verbal";
  const kind = part === "hela" || part === "verbal" || part === "kvant" ? null : part;
  const without = (start: string) => (before: WordResults) => Object.fromEntries(Object.entries(before).filter(([id]) => !id.startsWith(start)));
  return (
    <section className="page stats">
      <h1>Dina resultat</h1>
      <div className="stat-tabs">
        <div className="switch" role="group" aria-label="Vilken del vill du se?">
          {([["hela", "Hela provet"], ["verbal", "Verbalt"], ["kvant", "Kvantitativt"]] as const).map(([id, name]) => (
            <button key={id} type="button" aria-pressed={(half ?? "hela") === id} onClick={() => setPart(id)}>{name}</button>
          ))}
        </div>
        {half && (
          <div className="switch" role="group" aria-label="Vilket delprov vill du se?">
            <button type="button" aria-pressed={!kind} onClick={() => setPart(half)}>Alla</button>
            {HALVES[half].kinds.map((id) => <button key={id} type="button" aria-pressed={kind === id} onClick={() => setPart(id)}>{KIND[id].name}</button>)}
          </div>
        )}
      </div>
      {!half && <Whole tries={tries} show={setPart} />}
      {half && !kind && <Half key={half} half={half} tries={tries} />}
      {part === "ord" && <Level name="ord" tries={tries.ord} unit="ord i ordtestet" one="ord i ordtestet" href="#ordtest" start="Gör ett ordtest" />}
      {part === "mek" && <Level name="MEK" tries={tries.mek} unit="MEK-uppgifter" one="MEK-uppgift" href="#mek" start="Öva MEK" />}
      {part === "las" && <Level name="svensk läsförståelse" tries={tries.las} unit="frågor" one="fråga" href="#las" start="Läs en svensk text" />}
      {part === "elf" && <Level name="engelsk läsförståelse" tries={tries.elf} unit="frågor" one="fråga" href="#elf" start="Läs en engelsk text" />}
      {kind && isQuant(kind) && <Level name={KIND[kind].name} tries={tries[kind]} unit="uppgifter" one="uppgift" href={KIND[kind].href} start={`Öva ${KIND[kind].name}`} norm={QUANTITATIVE} />}
      {kind && <Weekly key={`week-${kind}`} kind={kind} />}
      {part === "ord" && <WordStats deck={deck} words={words} />}
      {part === "mek" && <MekStats progress={progress} items={items} practise={practise} />}
      {(part === "las" || part === "elf") && <Suspense><ReadingStats part={part} results={reading} /></Suspense>}
      {kind && isQuant(kind) && <Suspense><QuantStats part={kind} results={quant} /></Suspense>}
      {!half && <Why title="Varför räknas bara ditt första svar?" part="poang">Annars skulle nivån stiga när du gör om samma uppgifter. Nu visar den hur du klarar uppgifter du inte har sett förut, som på provet.</Why>}
      {part === "ord" && Object.keys(results).length > 0 && (
        <Reset key="ord" what="ordtesterna" question="Dina ordkort finns kvar." onReset={() => { setResults({}); forget(WORD_ROUND_KEY); }} />
      )}
      {part === "ord" && Object.keys(deck).length > 0 && (
        <Reset key="kort" what="ordkorten" question={`Du har övat på ${number(Object.keys(deck).length)} ord. Alla blir nya igen.`} onReset={() => setDeck({})} />
      )}
      {part === "mek" && tries.mek.total > 0 && <Reset key="mek" what="MEK-statistiken" onReset={reset} />}
      {(part === "las" || part === "elf") && tries[part].total > 0 && (
        <Reset key={`reset-${part}`} what={part === "las" ? "läsförståelsen" : "ELF"} onReset={() => setReading(without(part[0]!))} />
      )}
      {kind && isQuant(kind) && tries[kind].total > 0 && <Reset key={`reset-${kind}`} what={KIND[kind].name} onReset={() => setQuant(without(kind))} />}
      {!half && (SYNC ? <Kept /> : <Copy />)}
    </section>
  );
}

function MekStats({ progress, items, practise }: { progress: Progress; items: MekItem[]; practise(items: MekItem[]): void }) {
  const seen = items.filter((item) => progress.answers[item.id]);
  const missed = seen.filter((item) => !progress.answers[item.id]!.last);
  const row = (name: string, list: MekItem[]) => ({ name, ...firstTries(progress, list) });
  return (
    <>
      <div className="split">
        <div className="paper">
          <h2>MEK: andel rätt</h2>
          <h3>Efter antal luckor</h3>
          <Bars rows={["En lucka", "Två luckor", "Tre luckor"].map((name, i) => row(name, seen.filter((item) => gapCount(item) === i + 1)))} />
          <h3>Efter svårighet</h3>
          <Bars rows={["Lätt", "Medel", "Svår"].map((name, i) => row(name, seen.filter((item) => item.level === i + 1)))} />
        </div>
        <div className="paper">
          <h2>Dina MEK-pass</h2>
          {progress.exams.length ? (
            <ul className="exams">
              {progress.exams.slice(-8).reverse().map((exam) => (
                <li key={exam.at}>
                  <span>{exam.exam ? `MEK-pass ${exam.exam}` : "Eget MEK-pass"}, {new Date(exam.at).toLocaleDateString("sv-SE", { day: "numeric", month: "short" })}</span>
                  <strong>{exam.score} av {exam.items?.length ?? 10}</strong>
                </li>
              ))}
            </ul>
          ) : (
            <p>Du har inte gjort något MEK-pass än. <a href="#prov">Välj ett</a>.</p>
          )}
        </div>
      </div>
      {missed.length > 0 && (
        <>
          <div className="heading">
            <h2>Ord från MEK-uppgifter du missade</h2>
            <button type="button" className="main" onClick={() => practise(missed)}>{missed.length > 10 ? `Gör om 10 av ${missed.length} missade` : `Gör om ${missed.length} missade`}</button>
          </div>
          <dl className="glossary wide">
            {glossaryOf(missed).map((entry) => (
              <div key={entry.word}><dt>{entry.word}</dt><dd>{entry.meaning} <Missed word={entry.word} items={missed} answers={progress.answers} short /></dd></div>
            ))}
          </dl>
        </>
      )}
    </>
  );
}

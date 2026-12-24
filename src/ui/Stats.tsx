import { lazy, Suspense, useEffect, useState } from "react";
import { gapCount } from "../core/exam.ts";
import type { Deck } from "../core/memory.ts";
import { decimal, estimate, estimateTogether, VERBAL } from "../core/scale.ts";
import type { MekItem } from "../core/types.ts";
import { glossaryOf, type Word, type WordResults } from "../core/words.ts";
import { Bars } from "./Bars.tsx";
import { Confirm } from "./Confirm.tsx";
import { Compared } from "./Overview.tsx";
import { rangeText, Scale, type Part } from "./Scale.tsx";
import { firstReadingTries, isPassResults, PASS_RESULTS_KEY, READING_RESULTS_KEY, sum, type PassResult } from "./run.ts";
import { backup, ENOUGH, firstTries, firstWordTries, forget, isDeck, MEMORY_KEY, restore, useStored, WORD_RESULTS_KEY, WORD_ROUND_KEY, type Progress, type Tries } from "./store.ts";
import { SYNC, useAccount } from "./sync.ts";
import { Forecast } from "./Forecast.tsx";
import { Missed } from "./Missed.tsx";
import { Weekly } from "./Weekly.tsx";
import { Why } from "./Why.tsx";
import { WordStats } from "./WordStats.tsx";

const loadReading = () => import("./ReadingStats.tsx").catch(() => ({ default: () => <></> }));
const ReadingStats = lazy(loadReading);

const PARTS: { id: Part; name: string }[] = [
  { id: "hela", name: "Alla" },
  { id: "ord", name: "Ord" },
  { id: "las", name: "Läs" },
  { id: "mek", name: "MEK" },
  { id: "elf", name: "ELF" },
];
const list = new Intl.ListFormat("sv");
const enough = ({ total }: Tries) => total >= ENOUGH;

/** The estimated scaled score for one subtest, or what is missing before it can be shown. */
function Level({ name, tries, unit, one, href, start }: { name: string; tries: Tries; unit: string; one: string; href: string; /** What the button says. */ start: string }) {
  const guess = enough(tries) ? estimate(tries.right, tries.total) : null;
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
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([backup()], { type: "application/json" }));
    link.download = "axiom.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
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

export function Stats({ progress, items, words, practise, reset }: {
  progress: Progress;
  items: MekItem[];
  words: Word[];
  practise(items: MekItem[]): void;
  reset(): void;
}) {
  const [part, setPart] = useStored<Part>("luckan.part", "hela", (saved) => PARTS.some(({ id }) => id === saved));
  const [deck, setDeck] = useStored<Deck>(MEMORY_KEY, {}, isDeck);
  const [results, setResults] = useStored<WordResults>(WORD_RESULTS_KEY, {});
  const [reading, setReading] = useStored<WordResults>(READING_RESULTS_KEY, {});
  // Fetched ahead, so that the tabs with texts open at once.
  useEffect(() => void loadReading(), []);
  const las = firstReadingTries(reading, "las");
  const elf = firstReadingTries(reading, "elf");
  const mek = firstTries(progress);
  const ord = firstWordTries(results);
  return (
    <section className="page stats">
      <h1>Dina resultat</h1>
      <div className="switch" role="group" aria-label="Vad vill du se?">
        {PARTS.map(({ id, name }) => (
          <button key={id} type="button" aria-pressed={part === id} onClick={() => setPart(id)}>{name}</button>
        ))}
      </div>
      {part === "hela" && <Whole ord={ord} las={las} mek={mek} elf={elf} show={setPart} />}
      {part === "ord" && (
        <>
          <Level name="ord" tries={ord} unit="ord i ordtestet" one="ord i ordtestet" href="#ordtest" start="Gör ett ordtest" />
          <Weekly kind="ord" />
          <WordStats deck={deck} words={words} />
        </>
      )}
      {part === "mek" && (
        <>
          <Level name="MEK" tries={mek} unit="MEK-uppgifter" one="MEK-uppgift" href="#mek" start="Öva MEK" />
          <Weekly kind="mek" />
          <MekStats progress={progress} items={items} practise={practise} />
        </>
      )}
      {part === "las" && <Level name="svensk läsförståelse" tries={las} unit="frågor" one="fråga" href="#las" start="Läs en svensk text" />}
      {part === "elf" && <Level name="engelsk läsförståelse" tries={elf} unit="frågor" one="fråga" href="#elf" start="Läs en engelsk text" />}
      {(part === "las" || part === "elf") && <Weekly key={`week-${part}`} kind={part} />}
      {(part === "las" || part === "elf") && <Suspense><ReadingStats part={part} results={reading} /></Suspense>}
      {part === "hela" && <Scale />}
      {part === "hela" && <Why title="Varför räknas bara ditt första svar?" part="poang">Annars skulle nivån stiga när du gör om samma uppgifter. Nu visar den hur du klarar uppgifter du inte har sett förut, som på provet.</Why>}
      {part === "ord" && Object.keys(results).length > 0 && (
        <Reset key="ord" what="ordtesterna" question="Dina ordkort finns kvar." onReset={() => { setResults({}); forget(WORD_ROUND_KEY); }} />
      )}
      {part === "ord" && Object.keys(deck).length > 0 && (
        <Reset key="kort" what="ordkorten" question={`Du har övat på ${Object.keys(deck).length.toLocaleString("sv-SE")} ord. Alla blir nya igen.`} onReset={() => setDeck({})} />
      )}
      {part === "mek" && mek.total > 0 && <Reset key="mek" what="MEK-statistiken" onReset={reset} />}
      {(part === "las" || part === "elf") && { las, elf }[part].total > 0 && (
        <Reset key={`reset-${part}`} what={part === "las" ? "läsförståelsen" : "ELF"} onReset={() => setReading((before) => Object.fromEntries(Object.entries(before).filter(([id]) => !id.startsWith(part[0]!))))} />
      )}
      {part === "hela" && (SYNC ? <Kept /> : <Copy />)}
    </section>
  );
}

function Whole({ ord, las, mek, elf, show }: { ord: Tries; las: Tries; mek: Tries; elf: Tries; show(part: Part): void }) {
  const [passes] = useStored<PassResult[]>(PASS_RESULTS_KEY, [], isPassResults);
  const parts = [{ name: "ord", tries: ord }, { name: "läs", tries: las }, { name: "MEK", tries: mek }, { name: "ELF", tries: elf }];
  const counted = parts.filter(({ tries }) => enough(tries));
  const missing = parts.filter(({ tries }) => !enough(tries)).map(({ name }) => name);
  const guess = counted.length > 1 ? estimateTogether(counted.map(({ tries }) => tries)) : null;
  return (
    <>
      <div className="level">
        {guess ? (
          <>
            <strong><small>ca </small>{decimal(guess.score)}</strong>
            <p><b>Din nivå på verbala delen, i uppskattad normerad poäng.</b> Räknat på {list.format(counted.map(({ name }) => name))}{missing.length > 0 && `, som om ${missing.join(" och ")} gick lika bra`}.{rangeText(guess)} Tabellen är från {VERBAL.name}.</p>
          </>
        ) : (
          <p><b>Här visas din nivå på hela verbala delen</b> när du har svarat på minst {ENOUGH} frågor i två av delproven.</p>
        )}
      </div>
      <Compared
        parts={[
          { id: "ord", name: "Ord", tries: ord, href: "#ord" },
          { id: "las", name: "Läs", tries: las, href: "#las" },
          { id: "mek", name: "MEK", tries: mek, href: "#mek" },
          { id: "elf", name: "ELF", tries: elf, href: "#elf" },
        ]}
        show={show}
      />
      <Forecast />
      <Weekly />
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
        <a className="main" href="#helprov">Gör ett helt provpass</a>
      </div>
    </>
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

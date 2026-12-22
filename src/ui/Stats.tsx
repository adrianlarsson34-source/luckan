import { useState } from "react";
import { gapCount } from "../core/exam.ts";
import { dueWords, forecast, type Deck } from "../core/memory.ts";
import { decimal, estimate, estimateTogether, VERBAL } from "../core/scale.ts";
import type { MekItem } from "../core/types.ts";
import { glossaryOf, type Word, type WordResults } from "../core/words.ts";
import { Confirm } from "./Confirm.tsx";
import { ExamDay } from "./ExamDay.tsx";
import { range, Scale, type Part } from "./Scale.tsx";
import { firstReadingTries, isPassResults, PASS_RESULTS_KEY, READING_RESULTS_KEY, sum, type PassResult } from "./run.ts";
import { backup, ENOUGH, firstTries, firstWordTries, forget, isDeck, MEMORY_KEY, restore, useStored, WORD_RESULTS_KEY, WORD_ROUND_KEY, type Progress, type Tries } from "./store.ts";
import { SYNC, useAccount } from "./sync.ts";
import { Wall } from "./Wall.tsx";
import { Why } from "./Why.tsx";

const PARTS: { id: Part; name: string }[] = [
  { id: "hela", name: "Alla" },
  { id: "ord", name: "Ord" },
  { id: "las", name: "Läs" },
  { id: "mek", name: "MEK" },
  { id: "elf", name: "ELF" },
];
const list = new Intl.ListFormat("sv");
const percent = (part: number, whole: number) => (whole ? Math.round((100 * part) / whole) : 0);
const enough = ({ total }: Tries) => total >= ENOUGH;

function Bars({ rows }: { rows: { name: string; right: number; total: number }[] }) {
  return rows.map(({ name, right, total }) => (
    <div className="bar" key={name}>
      <span>{name}</span>
      <i><b style={{ width: `${percent(right, total)}%` }} /></i>
      <span>{total ? `${right} av ${total}` : "Ej provat"}</span>
    </div>
  ));
}

/** The estimated scaled score for one subtest, or what is missing before it can be shown. */
function Level({ name, tries, unit, one, href }: { name: string; tries: Tries; unit: string; one: string; href: string }) {
  const guess = enough(tries) ? estimate(tries.right, tries.total) : null;
  return (
    <div className="level">
      {guess ? (
        <>
          <strong><small>ca </small>{decimal(guess.score)}</strong>
          <p><b>Din nivå på {name}, i normerad poäng.</b> Du hade rätt på {tries.right} av {tries.total} {unit} första gången du såg dem. Spannet är {range(guess)} och krymper ju fler du gör.</p>
        </>
      ) : (
        <>
          <p><b>Svara på {ENOUGH - tries.total} {ENOUGH - tries.total === 1 ? one : unit} till</b> så visas din nivå på {name} i normerad poäng.</p>
          <a className="main" href={href}>Fortsätt</a>
        </>
      )}
    </div>
  );
}

/** Asks once more before anything is deleted. */
const Reset = ({ what, onReset }: { what: string; onReset(): void }) => (
  <div className="go"><Confirm className="quiet" label={`Nollställ ${what}`} sure={`Ja, radera ${what}`} keep="Behåll" onConfirm={onReset} /></div>
);

/** Everything is kept in this browser only, so the visitor can take a copy along. */
function Copy() {
  const [told, setTold] = useState("");
  const keep = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([backup()], { type: "application/json" }));
    link.download = "luckan.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    setTold("Kopian är sparad som luckan.json.");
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
            if (file) setTold(restore(await file.text()) ? "Kopian är inläst." : "Filen är inte en kopia från Luckan.");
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
  const las = firstReadingTries(reading, "las");
  const elf = firstReadingTries(reading, "elf");
  const mek = firstTries(progress);
  const ord = firstWordTries(results);
  return (
    <section className="page">
      <h1>Din statistik</h1>
      <div className="switch" role="group" aria-label="Vad vill du se?">
        {PARTS.map(({ id, name }) => (
          <button key={id} type="button" aria-pressed={part === id} onClick={() => setPart(id)}>{name}</button>
        ))}
      </div>
      {part === "hela" && <Whole ord={ord} las={las} mek={mek} elf={elf} show={setPart} />}
      {part === "ord" && (
        <>
          <Level name="ord" tries={ord} unit="ord i ordtestet" one="ord i ordtestet" href="#ordtest" />
          <WordStats deck={deck} words={words} />
        </>
      )}
      {part === "mek" && (
        <>
          <Level name="MEK" tries={mek} unit="MEK-uppgifter" one="MEK-uppgift" href="#mek" />
          <MekStats progress={progress} items={items} practise={practise} />
        </>
      )}
      {part === "las" && <Level name="läsförståelse" tries={las} unit="frågor" one="fråga" href="#las" />}
      {part === "elf" && <Level name="ELF" tries={elf} unit="frågor" one="fråga" href="#elf" />}
      <Scale key={part} part={part} />
      <Why title="Varför räknas bara ditt första svar?" part="poang">Annars skulle nivån stiga när du gör om samma uppgifter. Nu visar den hur du klarar uppgifter du inte har sett förut, som på provet.</Why>
      {part === "ord" && ord.total + Object.keys(deck).length > 0 && (
        <Reset key="ord" what="ordstatistiken" onReset={() => { setDeck({}); setResults({}); forget(WORD_ROUND_KEY); }} />
      )}
      {part === "mek" && mek.total > 0 && <Reset key="mek" what="MEK-statistiken" onReset={reset} />}
      {(part === "las" || part === "elf") && { las, elf }[part].total > 0 && (
        <Reset key={part} what={part === "las" ? "läsförståelsen" : "ELF"} onReset={() => setReading((before) => Object.fromEntries(Object.entries(before).filter(([id]) => !id.startsWith(part[0]!))))} />
      )}
      {SYNC ? <Kept /> : <Copy />}
    </section>
  );
}

function Whole({ ord, las, mek, elf, show }: { ord: Tries; las: Tries; mek: Tries; elf: Tries; show(part: Part): void }) {
  const [passes] = useStored<PassResult[]>(PASS_RESULTS_KEY, [], isPassResults);
  const parts = [{ name: "ord", tries: ord }, { name: "läs", tries: las }, { name: "MEK", tries: mek }, { name: "ELF", tries: elf }];
  const counted = parts.filter(({ tries }) => enough(tries));
  const missing = parts.filter(({ tries }) => !enough(tries)).map(({ name }) => name);
  const guess = counted.length > 1 ? estimateTogether(counted.map(({ tries }) => tries)) : null;
  const card = (id: Part, name: string, tries: Tries, unit: string, one: string) => (
    <button type="button" className="paper part" onClick={() => show(id)}>
      <span>{name}</span>
      <strong>{enough(tries) ? <><small>ca </small>{decimal(estimate(tries.right, tries.total).score)}</> : "–"}</strong>
      <span>{enough(tries) ? `${tries.right} av ${tries.total} rätt` : `${ENOUGH - tries.total} ${ENOUGH - tries.total === 1 ? one : unit} till behövs`}</span>
    </button>
  );
  return (
    <>
      <div className="level">
        {guess ? (
          <>
            <strong><small>ca </small>{decimal(guess.score)}</strong>
            <p><b>Din nivå på verbala delen, i normerad poäng.</b> Räknat på {list.format(counted.map(({ name }) => name))}{missing.length > 0 && `, som om ${missing.join(" och ")} gick lika bra`}. Spannet är {range(guess)}. Tabellen är från {VERBAL.name}.</p>
          </>
        ) : (
          <p><b>Här visas din nivå på hela verbala delen</b> när du har svarat på minst {ENOUGH} frågor i två av delproven.</p>
        )}
      </div>
      <div className="split four">
        {card("ord", "Ord", ord, "ord", "ord")}
        {card("las", "Läs", las, "frågor", "fråga")}
        {card("mek", "MEK", mek, "uppgifter", "uppgift")}
        {card("elf", "ELF", elf, "frågor", "fråga")}
      </div>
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

function WordStats({ deck, words }: { deck: Deck; words: Word[] }) {
  const now = Date.now();
  const coming = forecast(deck, now);
  const most = Math.max(1, ...coming);
  const day = (i: number) => (i === 0 ? "I dag" : new Date(now + i * 86400000).toLocaleDateString("sv-SE", { weekday: "short" }));
  const due = dueWords(deck, now).length;
  return (
    <>
      <ExamDay words={words} />
      <Wall deck={deck} words={words} />
      <div className="paper">
        <h2>Ord att repetera de närmaste dagarna</h2>
        <ol className="week">
          {coming.map((number, i) => (
            <li key={i}><b>{number}</b><i style={{ height: `${(number / most) * 84}px` }} /><span>{day(i)}</span></li>
          ))}
        </ol>
        <a className="main" href="#ordkort">{due ? `Repetera ${due} ord` : "Lär dig nya ord"}</a>
      </div>
    </>
  );
}

function MekStats({ progress, items, practise }: { progress: Progress; items: MekItem[]; practise(items: MekItem[]): void }) {
  const seen = items.filter((item) => progress.answers[item.id]);
  const missed = seen.filter((item) => !progress.answers[item.id]!.last);
  const row = (name: string, list: MekItem[]) => {
    const right = list.reduce((sum, item) => sum + progress.answers[item.id]!.right, 0);
    return { name, right, total: right + list.reduce((sum, item) => sum + progress.answers[item.id]!.wrong, 0) };
  };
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
          <h2>MEK: dina provpass</h2>
          {progress.exams.length ? (
            <ul className="exams">
              {progress.exams.slice(-8).reverse().map((exam) => (
                <li key={exam.at}>
                  <span>Provpass {exam.exam}, {new Date(exam.at).toLocaleDateString("sv-SE", { day: "numeric", month: "short" })}</span>
                  <strong>{exam.score} av 10</strong>
                </li>
              ))}
            </ul>
          ) : (
            <p>Du har inte gjort något provpass än. <a href="#prov">Välj ett</a>.</p>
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
              <div key={entry.word}><dt>{entry.word}</dt><dd>{entry.meaning}</dd></div>
            ))}
          </dl>
        </>
      )}
    </>
  );
}

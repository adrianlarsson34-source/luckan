import { useState } from "react";
import { accepts, booklet, NONE, partsFor, type Pass } from "../core/provpass.ts";
import type { Word } from "../core/words.ts";
import raw from "../data/provsvar.json";
import { Choose } from "./Choose.tsx";
import { Example } from "./Example.tsx";
import { Synonyms } from "./Synonyms.tsx";
import { WithWords } from "./words.tsx";

/** What there is to say about a part besides its key. The sentences and texts are not ours to show. */
interface Told {
  /** The page in the booklet for each question. */
  pages: number[];
  /** Each word followed by its five options. */
  ord?: string[][];
  mek?: string[][];
  /** Why each answer in LÄS is right, in our own words. */
  las?: string[];
  /** The same for MEK. */
  why?: string[];
}
const TOLD = raw as Record<string, Told>;

/** What the visitor can say about a question that went wrong, and what to do about it. */
const REASONS = [
  { id: "K", name: "Kunde inte", tip: <>Mest saknade du kunskapen. Då hjälper det att öva på den delen en stund varje dag, till exempel med <a href="#fem">fem minuter</a>.</> },
  { id: "L", name: "Läste fel", tip: "Mest läste du fel. Säg med egna ord vad frågan ber om innan du tittar på svarsförslagen." },
  { id: "T", name: "Hann inte", tip: <>Mest var det tiden. Gissa och gå vidare när du fastnar, och läs om <a href="#tiden">hur tiden räcker</a>.</> },
] as const;
/** With fewer than this, they say little about what to do. */
const SOME = 3;

function Reasons({ why }: { why: string }) {
  const counts = REASONS.map((reason) => ({ ...reason, count: [...why].filter((one) => one === reason.id).length })).filter(({ count }) => count).sort((a, b) => b.count - a.count);
  const total = counts.reduce((sum, { count }) => sum + count, 0);
  const [most, next] = counts;
  return (
    <p role="status" className="why-sum">
      {total < SOME ? "Välj varför det blev fel på några uppgifter, så ser du vad du ska öva på." : (
        <>{counts.map(({ name, count }) => `${name}: ${count}`).join(". ")}. {most!.count > (next?.count ?? 0) ? most!.tip : "Det är jämnt fördelat, så fortsätt markera efter nästa prov."}</>
      )}
    </p>
  );
}

/** The word as in our list, with what it means there if that says more than the answer. */
function AboutWord({ name, answer, words }: { name: string; answer: string; words: Word[] }) {
  const word = words.find((one) => one.word.toLowerCase() === name.toLowerCase());
  if (!word) return null;
  return (
    <div className="told-why">
      {word.meaning.toLowerCase() !== answer.toLowerCase() && <p><b>{name}</b> betyder {word.meaning}.</p>}
      <Synonyms of={word.synonyms} />
      {word.example && <Example text={word.example} />}
    </div>
  );
}

function Item({ i, pass, pick, told, words, reason, setReason }: { i: number; pass: Pass; pick: string; told: Told; words: Word[]; reason: string; setReason(reason: string): void }) {
  const right = accepts(pass, i, pick);
  const word = i < 10 ? told.ord?.[i] : undefined;
  const mek = i >= 20 && i < 30 ? told.mek?.[i - 20] : undefined;
  const options = word?.slice(1) ?? mek;
  const why = mek ? told.why?.[i - 20] : pass.kind === "verbal" && i >= 10 && i < 20 ? told.las?.[i - 10] : undefined;
  const page = told.pages[i];
  const key = [..."ABCDE"].filter((letter) => accepts(pass, i, letter));
  return (
    <li className={right ? "right" : "wrong"}>
      <div className="asked-about">
        <h4>{word ? `${i + 1}. ${word[0]}` : `Uppgift ${i + 1}`}</h4>
        <small>{right ? "Rätt" : pick === NONE ? "Inget svar" : "Fel"}</small>
      </div>
      {options ? (
        <ol>
          {options.map((text, at) => {
            const letter = "ABCDE"[at]!;
            const state = key.includes(letter) ? "right" : letter === pick ? "wrong" : "";
            return (
              <li key={letter} className={state}>
                <b>{letter}</b><span>{text}</span>
                {state && <small>{state === "wrong" ? "Ditt svar" : letter === pick ? "Ditt svar, rätt" : "Rätt svar"}</small>}
              </li>
            );
          })}
        </ol>
      ) : <p>Rätt svar är <b>{key.join(" eller ")}</b>.{!right && pick !== NONE && <> Du svarade {pick}.</>}</p>}
      {word && <AboutWord name={word[0]!} answer={word["ABCDE".indexOf(pass.key[i]!) + 1]!} words={words} />}
      {why && <p className="told-why">{why}</p>}
      {!word && page && <a href={`${booklet(pass)}#page=${page}`} target="_blank" rel="noopener">Se uppgiften i häftet, sida {page}</a>}
      {!right && (
        <div className="chips" role="group" aria-label={`Varför blev uppgift ${i + 1} fel?`}>
          {REASONS.map(({ id, name }) => <button key={id} type="button" aria-pressed={reason === id} onClick={() => setReason(reason === id ? NONE : id)}>{name}</button>)}
        </div>
      )}
    </li>
  );
}

/** Every question after marking: what was chosen, what is right and why. */
export default function Review({ id, pass, picks, why, setWhy }: { id: string; pass: Pass; picks: string; why: string; setWhy(why: string): void }) {
  const missed = [...picks].filter((pick, i) => !accepts(pass, i, pick)).length;
  const [every, setEvery] = useState(missed === 0);
  const told = TOLD[id]!;
  return (
    <WithWords all>
      {(words) => (
        <section className="review">
          <h2 className="ready">Gå igenom dina svar</h2>
          {missed > 0 && <Choose label="Visa" options={[{ id: "fel", name: `Fel och tomma, ${missed}` }, { id: "alla", name: `Alla ${picks.length}` }]} chosen={every ? "alla" : "fel"} onChoose={(chosen) => setEvery(chosen === "alla")} />}
          {missed > 0 && <Reasons why={why} />}
          {partsFor(pass.kind, picks.length).map(({ name, from, to }) => {
            const shown = Array.from({ length: to - from + 1 }, (_, at) => from - 1 + at).filter((i) => every || !accepts(pass, i, picks[i]));
            return shown.length > 0 && (
              <div key={name}>
                <h3>{name}</h3>
                {name === "LÄS" && <p>{told.las ? "Förklaringarna är våra egna. Texterna står i häftet." : "Texterna står i häftet. Förklaringar i LÄS finns hittills till provet hösten 2026."}</p>}
                {name === "MEK" && <p>{told.why ? "Förklaringarna är våra egna. Meningarna står i häftet." : "Meningarna står i häftet. Förklaringar i MEK finns hittills till de åtta senaste proven."}</p>}
                <ul>{shown.map((i) => <Item key={i} i={i} pass={pass} pick={picks[i]!} told={told} words={words} reason={why[i]!} setReason={(reason) => setWhy(why.slice(0, i) + reason + why.slice(i + 1))} />)}</ul>
              </div>
            );
          })}
        </section>
      )}
    </WithWords>
  );
}

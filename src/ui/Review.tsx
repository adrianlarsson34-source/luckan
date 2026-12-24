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
  /** Why each answer in MEK is right, in our own words. */
  why?: string[];
}
const TOLD = raw as Record<string, Told>;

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

function Item({ i, pass, pick, told, words }: { i: number; pass: Pass; pick: string; told: Told; words: Word[] }) {
  const right = accepts(pass, i, pick);
  const word = i < 10 ? told.ord?.[i] : undefined;
  const mek = i >= 20 && i < 30 ? told.mek?.[i - 20] : undefined;
  const options = word?.slice(1) ?? mek;
  const why = mek && told.why?.[i - 20];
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
    </li>
  );
}

/** Every question after marking: what was chosen, what is right and why. */
export default function Review({ id, pass, picks }: { id: string; pass: Pass; picks: string }) {
  const missed = [...picks].filter((pick, i) => !accepts(pass, i, pick)).length;
  const [every, setEvery] = useState(missed === 0);
  const told = TOLD[id]!;
  return (
    <WithWords all>
      {(words) => (
        <section className="review">
          <h2 className="ready">Gå igenom dina svar</h2>
          {missed > 0 && <Choose label="Visa" options={[{ id: "fel", name: `Fel och tomma, ${missed}` }, { id: "alla", name: `Alla ${picks.length}` }]} chosen={every ? "alla" : "fel"} onChoose={(chosen) => setEvery(chosen === "alla")} />}
          {partsFor(pass.kind, picks.length).map(({ name, from, to }) => {
            const shown = Array.from({ length: to - from + 1 }, (_, at) => from - 1 + at).filter((i) => every || !accepts(pass, i, picks[i]));
            return shown.length > 0 && (
              <div key={name}>
                <h3>{name}</h3>
                {name === "MEK" && <p>{told.why ? "Förklaringarna är våra egna. Meningarna står i häftet." : "Meningarna står i häftet. Förklaringar i MEK finns hittills till de åtta senaste proven."}</p>}
                <ul>{shown.map((i) => <Item key={i} i={i} pass={pass} pick={picks[i]!} told={told} words={words} />)}</ul>
              </div>
            );
          })}
        </section>
      )}
    </WithWords>
  );
}

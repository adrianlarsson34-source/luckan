import { useEffect, useRef, useState } from "react";
import type { GenerationResult, Step } from "../core/pipeline.ts";
import { GAP, type GenerationRequest, type Level, type MekItem } from "../core/types.ts";
import { errorText, findGenerator, type Generator } from "./model.ts";

const TOPICS = ["Medeltiden", "Klimat och natur", "Psykologi", "Konst och musik", "Ekonomi", "Språkhistoria", "Rymden", "Rättsväsendet"];
const STEPS: { id: Step; title: string; text: string }[] = [
  { id: "write", title: "Skriver", text: "AI skriver nya texter, svarsförslag och förklaringar." },
  { id: "check", title: "Kontrollerar formen", text: "Kod stoppar fel antal ord, dubbletter och svar som redan står i texten." },
  { id: "review", title: "Löser utan facit", text: "Ett nytt anrop löser uppgiften blint. Bara uppgifter med ett enda försvarbart svar blir kvar." },
];

export function Create({ mine, add, remove, practise }: {
  mine: MekItem[];
  add(items: MekItem[]): void;
  remove(id: string): void;
  practise(items: MekItem[]): void;
}) {
  // undefined while looking for a way to reach Claude, null when there is none
  const [generator, setGenerator] = useState<{ run: Generator } | null | undefined>();
  const [topic, setTopic] = useState(TOPICS[0]!);
  const [gaps, setGaps] = useState<GenerationRequest["gaps"]>("mixed");
  const [level, setLevel] = useState<Level>(2);
  const [count, setCount] = useState(3);
  const [step, setStep] = useState<Step | null>(null);
  const [result, setResult] = useState<GenerationResult | null>(null);
  const [error, setError] = useState("");
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    findGenerator().then(
      (run) => mounted.current && setGenerator(run ? { run } : null),
      () => mounted.current && setGenerator(null),
    );
    return () => {
      mounted.current = false;
    };
  }, []);

  const create = async () => {
    if (!generator || step) return;
    setError("");
    setResult(null);
    try {
      const made = await generator.run({ topic, gaps, level, count }, setStep);
      add(made.accepted);
      setResult(made);
    } catch (problem) {
      setError(errorText(problem));
    } finally {
      setStep(null);
    }
  };

  const active = STEPS.findIndex((entry) => entry.id === step);
  return (
    <section className="page">
      <h1>Skapa nya uppgifter</h1>
      <div className="split">
        <form
          className="paper"
          onSubmit={(event) => {
            event.preventDefault();
            void create();
          }}
        >
          <label htmlFor="topic">Ämne</label>
          <input id="topic" value={topic} maxLength={80} required onChange={(event) => setTopic(event.target.value)} />
          <div className="chips">
            {TOPICS.map((name) => (
              <button key={name} type="button" aria-pressed={name === topic} onClick={() => setTopic(name)}>
                {name}
              </button>
            ))}
          </div>
          <div className="fields">
            <label>
              Luckor
              <select id="gaps" value={gaps} onChange={(event) => setGaps(event.target.value === "mixed" ? "mixed" : (Number(event.target.value) as 1 | 2 | 3))}>
                <option value="mixed">Blandat</option>
                <option value="1">En</option>
                <option value="2">Två</option>
                <option value="3">Tre</option>
              </select>
            </label>
            <label>
              Svårighet
              <select id="level" value={level} onChange={(event) => setLevel(Number(event.target.value) as Level)}>
                <option value="1">Lätt</option>
                <option value="2">Medel</option>
                <option value="3">Svår</option>
              </select>
            </label>
            <label>
              Antal
              <select id="count" value={count} onChange={(event) => setCount(Number(event.target.value))}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
          </div>
          <button type="submit" className="main" disabled={!generator || step !== null || !topic.trim()}>
            {step ? "Skapar uppgifter" : "Skapa uppgifter"}
          </button>
          {generator === null && (
            <p className="note">Generatorn är inte ansluten i den här versionen av sidan. Uppgifterna under Träna och Provpass fungerar som vanligt.</p>
          )}
          {step && <p className="note">Det kan ta någon minut.</p>}
          {error && <p className="note bad" role="alert">{error}</p>}
          {result && (
            <div className="note" role="status">
              <p>
                <strong>{result.accepted.length} godkända</strong>, {result.rejected.length} bortsorterade.
              </p>
              {result.accepted.length > 0 && (
                <button type="button" className="main" onClick={() => practise(result.accepted)}>
                  Lös dem nu
                </button>
              )}
              {result.rejected.map((entry, i) => (
                <details key={i}>
                  <summary>{entry.reason}</summary>
                  <p>{entry.text}</p>
                </details>
              ))}
            </div>
          )}
        </form>
        <ol className="steps">
          {STEPS.map((entry, i) => (
            <li key={entry.id} className={step && i === active ? "now" : (step && i < active) || result ? "done" : ""}>
              <h2>{entry.title}</h2>
              <p>{entry.text}</p>
            </li>
          ))}
        </ol>
      </div>
      {mine.length > 0 && (
        <>
          <div className="heading">
            <h2>Dina uppgifter ({mine.length})</h2>
            <button type="button" className="quiet" onClick={() => practise(mine)}>
              Träna på dem
            </button>
          </div>
          <ul className="mine">
            {mine.map((item) => (
              <li key={item.id}>
                <p>{item.text.replaceAll(GAP, "_____")}</p>
                <button type="button" className="quiet" onClick={() => remove(item.id)} aria-label={`Ta bort uppgiften ${item.text.slice(0, 40)}`}>
                  Ta bort
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

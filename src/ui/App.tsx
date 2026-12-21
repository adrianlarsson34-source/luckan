import { useCallback, useEffect, useMemo, useState } from "react";
import { buildExams, gapCount } from "../core/exam.ts";
import { shuffle } from "../core/random.ts";
import type { MekItem } from "../core/types.ts";
import rawBank from "../data/bank.json";
import { Home } from "./Home.tsx";
import { Create } from "./Create.tsx";
import { newSession, score, secondsUsed, type Session } from "./session.ts";
import { Sheet } from "./Sheet.tsx";
import { Stats } from "./Stats.tsx";
import { emptyProgress, recordAnswer, useStored, type Progress } from "./store.ts";

const BANK = rawBank as MekItem[];
const EXAMS = buildExams(BANK);
const ROUND = 10;
const VIEWS = { start: "Start", trana: "Träna", prov: "Provpass", skapa: "Skapa", framsteg: "Framsteg", om: "Om" } as const;
type View = keyof typeof VIEWS;

/** The generator needs either our server or a host page that provides a model. */
const CAN_CREATE = Boolean(import.meta.env.VITE_GENERATOR_API || window.claude?.use);
const MENU = Object.entries(VIEWS).filter(([id]) => id !== "skapa" || CAN_CREATE);

const viewFromHash = (): View => {
  const name = location.hash.slice(1);
  return MENU.some(([id]) => id === name) ? (name as View) : "start";
};

interface Filter {
  gaps: number;
  level: number;
}

/** Ten questions for a round: unseen ones first, then missed ones, then the rest. */
function pickRound(progress: Progress, filter: Filter): MekItem[] {
  const rank = (item: MekItem) => {
    const answer = progress.answers[item.id];
    return !answer ? 0 : answer.last ? 2 : 1;
  };
  return shuffle([...BANK, ...progress.mine])
    .filter((item) => (!filter.gaps || gapCount(item) === filter.gaps) && (!filter.level || item.level === filter.level))
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, ROUND);
}

const practiceRound = (items: MekItem[], title: string) => newSession({ mode: "practice", title, items });

export function App() {
  const [view, setView] = useState(viewFromHash);
  const [progress, setProgress] = useStored("luckan.progress", emptyProgress);
  const [filter, setFilter] = useStored<Filter>("luckan.filter", { gaps: 0, level: 0 });
  const [practice, setPractice] = useStored<Session | null>("luckan.practice", null);
  const [exam, setExam] = useStored<Session | null>("luckan.exam", null);

  useEffect(() => {
    const onHash = () => {
      setView(viewFromHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const newRound = useCallback(
    (wanted: Filter) => setPractice(practiceRound(pickRound(progress, wanted), "Övning")),
    [progress, setPractice],
  );
  useEffect(() => {
    if (!practice) newRound(filter);
  }, [practice, filter, newRound]);

  const practise = (items: MekItem[]) => {
    setPractice(practiceRound(shuffle(items).slice(0, ROUND), "Övning"));
    location.hash = "trana";
  };

  const pickPractice = (i: number, option: number) => {
    if (!practice || practice.picks[i] !== null) return;
    const item = practice.items[i]!;
    setPractice({ ...practice, picks: practice.picks.with(i, option) });
    setProgress((before) => recordAnswer(before, item.id, option === item.answer));
  };

  const finishExam = useCallback(() => {
    if (!exam || exam.finishedAt) return;
    const done = { ...exam, finishedAt: Date.now(), current: 0 };
    setExam(done);
    setProgress((before) => {
      const answered = done.items.reduce((all, item, i) => recordAnswer(all, item.id, done.picks[i] === item.answer), before);
      const entry = { exam: done.exam ?? 0, score: score(done), seconds: secondsUsed(done), at: done.finishedAt };
      return { ...answered, exams: [...answered.exams, entry] };
    });
  }, [exam, setExam, setProgress]);

  const allItems = useMemo(() => [...BANK, ...progress.mine], [progress.mine]);
  const best = (n: number) => Math.max(-1, ...progress.exams.filter((entry) => entry.exam === n).map((entry) => entry.score));

  return (
    <>
      <header className={view === "start" ? "top over" : "top"}>
        <a className="brand" href="#start">
          Luck<i>an</i>
        </a>
        <nav aria-label="Huvudmeny">
          {MENU.map(([id, name]) => (
            <a key={id} href={`#${id}`} aria-current={view === id ? "page" : undefined}>{name}</a>
          ))}
        </nav>
      </header>
      <main key={view}>
        {view === "start" && <Home bankSize={BANK.length} exams={EXAMS.length} />}
        {view === "trana" && practice && (
          <section className="page">
            <div className="heading">
              <h1>Träna</h1>
              <div className="filters">
                <label>
                  Luckor
                  <select id="filter-gaps" value={filter.gaps} onChange={(event) => { const next = { ...filter, gaps: Number(event.target.value) }; setFilter(next); newRound(next); }}>
                    <option value={0}>Alla</option><option value={1}>En</option><option value={2}>Två</option><option value={3}>Tre</option>
                  </select>
                </label>
                <label>
                  Svårighet
                  <select id="filter-level" value={filter.level} onChange={(event) => { const next = { ...filter, level: Number(event.target.value) }; setFilter(next); newRound(next); }}>
                    <option value={0}>Alla</option><option value={1}>Lätt</option><option value={2}>Medel</option><option value={3}>Svår</option>
                  </select>
                </label>
              </div>
            </div>
            <Sheet
              session={practice}
              go={(current) => setPractice({ ...practice, current })}
              pick={pickPractice}
              finish={() => {}}
              again={() => newRound(filter)}
              againLabel="Ny omgång"
            />
          </section>
        )}

        {view === "prov" && (
          <section className="page">
            {exam ? (
              <>
                <h1>Provpass {exam.exam}</h1>
                <Sheet
                  session={exam}
                  go={(current) => setExam({ ...exam, current })}
                  pick={(i, option) => exam.finishedAt || setExam({ ...exam, picks: exam.picks.with(i, option) })}
                  finish={finishExam}
                  again={() => setExam(null)}
                  againLabel="Välj nytt provpass"
                />
              </>
            ) : (
              <>
                <h1>Provpass på tid</h1>
                <p className="lead">Tio uppgifter på åtta minuter, med lika många luckor per uppgift som i provet hösten 2024. Svaren visas när du har lämnat in.</p>
                <ul className="tests">
                  {EXAMS.map((items, i) => (
                    <li key={i}>
                      <button type="button" onClick={() => setExam(newSession({ mode: "exam", title: "Svarsformulär", exam: i + 1, items }))}>
                        <b aria-hidden="true">{i + 1}</b>
                        <strong>Provpass {i + 1}</strong>
                        <span>{best(i + 1) >= 0 ? `Bäst: ${best(i + 1)} av 10` : "Inte gjort än"}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        )}

        {view === "skapa" && (
          <Create
            mine={progress.mine}
            add={(items) => setProgress((before) => ({ ...before, mine: [...items, ...before.mine] }))}
            remove={(id) => setProgress((before) => ({ ...before, mine: before.mine.filter((item) => item.id !== id) }))}
            practise={practise}
          />
        )}

        {view === "framsteg" && (
          <Stats
            progress={progress}
            items={allItems}
            practise={practise}
            reset={() => setProgress((before) => ({ ...emptyProgress, mine: before.mine }))}
          />
        )}

        {view === "om" && (
          <section className="page about">
            <h1>Om Luckan</h1>
            <p className="lead">Luckan är en fri övningssida för MEK, delprovet där man fyller luckor i korta texter. Den har {BANK.length} uppgifter och {EXAMS.length} provpass{CAN_CREATE && ", och kan skapa fler"}.</p>
            <h2>Texterna är nyskrivna</h2>
            <p>Uppgifterna är skrivna av AI i provets stil. Inga meningar kommer från tidningsartiklar eller gamla högskoleprov, eftersom de texterna kan vara skyddade av upphovsrätt.</p>
            {CAN_CREATE && (
              <>
                <h2>Så kontrolleras nya uppgifter</h2>
                <p>Varje uppgift som skapas på sidan löses av ett separat AI-anrop som inte får se facit. Om svaret blir ett annat, eller om fler än ett förslag går att försvara, kastas uppgiften.</p>
              </>
            )}
            <h2>Det här vet vi inte</h2>
            <p>Uppgifterna är inte utprövade på provdeltagare. Nivåerna lätt, medel och svår är en bedömning, och ditt resultat här går inte att räkna om till poäng på högskoleprovet. Hittar du ett fel har du troligen rätt.</p>
            <h2>Dina svar stannar hos dig</h2>
            <p>Resultaten sparas bara i din webbläsare.{CAN_CREATE && " När du skapar uppgifter skickas ämnet du skriver till en AI-tjänst."}</p>
            <p>Luckan är ett fristående projekt utan koppling till UHR. Riktiga prov finns på <a href="https://www.studera.nu/hogskoleprov/om/forbereda/tidigare/">studera.nu</a>.</p>
          </section>
        )}
      </main>
      <footer className="foot">
        <p>Luckan är ett fristående projekt utan koppling till UHR. Texterna är nyskrivna av AI.</p>
        <nav aria-label="Sidfot">
          <a href="#om">Om Luckan</a>
          <a href="https://www.studera.nu/hogskoleprov/">Högskoleprovet på studera.nu</a>
        </nav>
      </footer>
    </>
  );
}

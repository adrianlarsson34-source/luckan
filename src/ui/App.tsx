import { useCallback, useEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { allCards } from "../core/cards.ts";
import { decimal, estimate } from "../core/scale.ts";
import { buildExams, gapCount } from "../core/exam.ts";
import { shuffle } from "../core/random.ts";
import type { MekItem } from "../core/types.ts";
import rawBank from "../data/bank.json";
import { Cards } from "./Cards.tsx";
import { Create } from "./Create.tsx";
import { Daily, dailyDone } from "./Daily.tsx";
import { Home } from "./Home.tsx";
import { calm } from "./motion.ts";
import { Mek } from "./Mek.tsx";
import { newSession, score, secondsUsed, type Session } from "./session.ts";
import { Sheet } from "./Sheet.tsx";
import { useSound } from "./sound.ts";
import { ENOUGH, Stats } from "./Stats.tsx";
import { WordList } from "./WordList.tsx";
import { emptyProgress, firstTries, recordAnswer, useStored, type Progress } from "./store.ts";

const BANK = rawBank as MekItem[];
const EXAMS = buildExams(BANK);
const CARDS = allCards(BANK);
const ROUND = 10;
const VIEWS = { start: "Start", mek: "MEK", trana: "Öva", prov: "Provpass", dagens: "Dagens lucka", skapa: "Skapa", ord: "Ordkort", ordlista: "Ordlista", framsteg: "Statistik", om: "Om" } as const;
type View = keyof typeof VIEWS;

/** The generator needs either our server or a host page that provides a model. */
const CAN_CREATE = Boolean(import.meta.env.VITE_GENERATOR_API || window.claude?.use);
const OPEN_VIEWS = Object.entries(VIEWS).filter(([id]) => id !== "skapa" || CAN_CREATE);
const isOpen = (view: View) => OPEN_VIEWS.some(([id]) => id === view);

/** The menu has one entry per section. Pages in the same section share a row of tabs. */
const SECTIONS: { name: string; first: View; pages: View[] }[] = [
  { name: "MEK", first: "mek", pages: ["trana", "prov", "dagens", "skapa"] },
  { name: "Ord", first: "ord", pages: ["ord", "ordlista"] },
  { name: "Statistik", first: "framsteg", pages: [] },
];

const viewFromHash = (): View => {
  const name = location.hash.slice(1);
  return OPEN_VIEWS.some(([id]) => id === name) ? (name as View) : "start";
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
    const show = () => {
      flushSync(() => setView(viewFromHash()));
      window.scrollTo({ top: 0, behavior: "instant" });
    };
    // The new page opens like a gap in the old one, where the browser can animate it.
    const onHash = () => {
      if (document.startViewTransition && !calm()) document.startViewTransition(show);
      else show();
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

  const answered = (item: MekItem, right: boolean) => setProgress((before) => recordAnswer(before, item.id, right));

  const practise = (items: MekItem[]) => {
    setPractice(practiceRound(shuffle(items).slice(0, ROUND), "Övning"));
    location.hash = "trana";
  };

  const pickPractice = (i: number, option: number) => {
    if (!practice || practice.picks[i] !== null) return;
    const item = practice.items[i]!;
    setPractice({ ...practice, picks: practice.picks.with(i, option) });
    answered(item, option === item.answer);
  };

  const finishExam = useCallback(() => {
    if (!exam || exam.finishedAt) return;
    const done = { ...exam, finishedAt: Date.now(), current: 0 };
    setExam(done);
    window.scrollTo({ top: 0, behavior: "instant" });
    setProgress((before) => {
      const results = done.items.reduce((all, item, i) => recordAnswer(all, item.id, done.picks[i] === item.answer), before);
      const entry = { exam: done.exam ?? 0, score: score(done), seconds: secondsUsed(done), at: done.finishedAt };
      return { ...results, exams: [...results.exams, entry] };
    });
  }, [exam, setExam, setProgress]);

  const tries = firstTries(progress);
  const level = tries.total >= ENOUGH ? decimal(estimate(tries.right, tries.total).score) : null;
  const section = SECTIONS.find(({ first, pages }) => first === view || pages.includes(view));
  const [sound, toggleSound] = useSound();
  const allItems = useMemo(() => [...BANK, ...progress.mine], [progress.mine]);
  const best = (n: number) => Math.max(-1, ...progress.exams.filter((entry) => entry.exam === n).map((entry) => entry.score));

  return (
    <>
      <header className={view === "start" ? "top over" : "top"}>
        <a className="brand" href="#start" aria-label="Luckan, till startsidan">
          Luck<i>an</i>
        </a>
        <button type="button" className="sound" aria-pressed={sound} onClick={toggleSound}>
          Ljud {sound ? "på" : "av"}
        </button>
      </header>
      <nav className="dock" aria-label="Huvudmeny">
        {SECTIONS.map((entry) => (
          <a key={entry.first} href={`#${entry.first}`} aria-current={view === entry.first ? "page" : entry === section ? "true" : undefined}>{entry.name}</a>
        ))}
      </nav>
      {section?.pages.includes(view) && (
        <nav className="tabs" aria-label={section.name}>
          {section.pages.filter(isOpen).map((id) => (
            <a key={id} href={`#${id}`} aria-current={view === id ? "page" : undefined}>{VIEWS[id]}</a>
          ))}
        </nav>
      )}
      <main key={view}>
        {view === "start" && <Home bank={BANK} cards={CARDS} exams={EXAMS.length} onAnswer={answered} />}
        {view === "dagens" && <section className="page"><Daily bank={BANK} onAnswer={answered} /></section>}
        {view === "mek" && (
          <Mek
            level={level}
            dailyDone={dailyDone()}
            ongoing={exam && !exam.finishedAt ? (exam.exam ?? null) : null}
            canCreate={CAN_CREATE}
            exams={EXAMS.length}
          />
        )}
        {view === "ordlista" && <WordList cards={CARDS} />}
        {view === "ord" && <Cards cards={CARDS} />}
        {view === "trana" && practice && (
          <section className="page">
            <div className="heading">
              <h1>Öva i lugn och ro</h1>
              {level && (
                <a className="streak" href="#framsteg">Din nivå <b>ca {level}</b></a>
              )}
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
            wordCount={CARDS.length}
            practise={practise}
            reset={() => setProgress((before) => ({ ...emptyProgress, mine: before.mine }))}
          />
        )}

        {view === "om" && (
          <section className="page about">
            <h1>Om Luckan</h1>
            <p className="lead">Luckan är en fri övningssida för högskoleprovet. Du övar på MEK, där man fyller luckor i korta texter, och på svåra ord. Den har {BANK.length} uppgifter och {EXAMS.length} provpass och {CARDS.length} ord{CAN_CREATE && ", och kan skapa fler uppgifter"}.</p>
            <h2>Texterna är nyskrivna</h2>
            <p>Uppgifterna är skrivna av AI i provets stil. Inga meningar kommer från tidningsartiklar eller gamla högskoleprov, eftersom de texterna kan vara skyddade av upphovsrätt.</p>
            {CAN_CREATE && (
              <>
                <h2>Så kontrolleras nya uppgifter</h2>
                <p>Varje uppgift som skapas på sidan löses av ett separat AI-anrop som inte får se facit. Om svaret blir ett annat, eller om fler än ett förslag går att försvara, kastas uppgiften.</p>
              </>
            )}
            <h2>Det här vet vi inte</h2>
            <p>Uppgifterna är inte utprövade på provdeltagare. Nivåerna lätt, medel och svår är en bedömning, så de kan vara lättare eller svårare än de riktiga. Hittar du ett fel har du troligen rätt.</p>
            <h2>Så räknas den normerade poängen</h2>
            <p>Vi tar din andel rätt, räknar om den till antal rätt av 80 och läser av UHR:s tabell för verbala delen från senaste provet. Det finns ingen officiell tabell för bara MEK, så poängen är en uppskattning. Bara första gången du ser en uppgift räknas i din nivå.</p>
            <h2>Dina svar stannar hos dig</h2>
            <p>Resultaten sparas bara i din webbläsare.{CAN_CREATE && " När du skapar uppgifter skickas ämnet du skriver till en AI-tjänst."}</p>
            <p>Luckan är ett fristående projekt utan koppling till UHR. Riktiga prov finns på <a href="https://www.studera.nu/hogskoleprov/om/forbereda/tidigare/">studera.nu</a>.</p>
          </section>
        )}
      </main>
      <footer className="foot">
        <a className="sign" href="#start" aria-label="Till startsidan">Luck<i>an</i></a>
        <div>
          <p>Ett projekt av Adrian Larsson, utan koppling till UHR.</p>
          <nav aria-label="Sidfot">
            <a href="#mek">Öva MEK</a>
            <a href="#ord">Öva ord</a>
            <a href="#om">Om Luckan</a>
            <a href="https://www.studera.nu/hogskoleprov/">Högskoleprovet på studera.nu</a>
          </nav>
        </div>
      </footer>
    </>
  );
}

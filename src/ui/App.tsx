import { lazy, Suspense, useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { decimal, estimate } from "../core/scale.ts";
import { buildExams, gapCount } from "../core/exam.ts";
import { dueWords, type Deck } from "../core/memory.ts";
import { shuffle } from "../core/random.ts";
import type { MekItem } from "../core/types.ts";
import type { WordResults } from "../core/words.ts";
import rawBank from "../data/bank.json";
import { Cards } from "./Cards.tsx";
import { Create } from "./Create.tsx";
import { Daily, dailyDone } from "./Daily.tsx";
import { Duel, duelCode, runningDuel } from "./Duel.tsx";
import { Fresh } from "./Fresh.tsx";
import { Home } from "./Home.tsx";
import { calm } from "./motion.ts";
import { Hub } from "./Hub.tsx";
import { Konto } from "./Konto.tsx";
import { OrdTest } from "./OrdTest.tsx";
import { isSession, newSession, score, secondsLeft, secondsUsed, type Session } from "./session.ts";
import { Sheet } from "./Sheet.tsx";
import { firstReadingTries, isRunning, isSavedRun, PASS_KEY, READING_RESULTS_KEY, type Run } from "./run.ts";
import { useSound } from "./sound.ts";
import { Stats } from "./Stats.tsx";
import { SYNC, useAccount } from "./sync.ts";
import { WordList } from "./WordList.tsx";
import { WithWords } from "./words.tsx";
import { fromExams, total } from "virtual:front";
import { bestScore, isFilter, isProgress, type Filter, load, emptyProgress, ENOUGH, firstTries, firstWordTries, isDeck, MEMORY_KEY, recordAnswer, useStored, WORD_RESULTS_KEY, type Progress, type Tries } from "./store.ts";

const BANK = rawBank as MekItem[];
const EXAMS = buildExams(BANK);
const ROUND = 10;
/** A new version of the site may have replaced the file while the page was open. */
const Reading = lazy(() => import("./Reading.tsx").catch(() => ({ default: () => <p className="page">Sidan kunde inte öppnas. Ladda om och försök igen.</p> })));
const VIEWS = { start: "Start", mek: "MEK", trana: "Öva", prov: "Provpass", dagens: "Dagens lucka", skapa: "Skapa", ord: "Ord", ordkort: "Repetera", ordtest: "Ordtest", ordlista: "Ordlista", lasa: "Läsförståelse", las: "Svenska", elf: "Engelska", helprov: "Helt provpass", tavla: "Tävla", framsteg: "Statistik", konto: "Konto", om: "Om" } as const;
type View = keyof typeof VIEWS;

/** The generator needs either our server or a host page that provides a model. */
const CAN_CREATE = Boolean(import.meta.env.VITE_GENERATOR_API || window.claude?.use);
const OPEN_VIEWS = Object.entries(VIEWS).filter(([id]) => (id !== "skapa" || CAN_CREATE) && (id !== "konto" || SYNC));
const isOpen = (view: View) => OPEN_VIEWS.some(([id]) => id === view);

/** The menu has one entry per section. Pages in the same section share a row of tabs. */
/** The short name is used in the menu on phones. */
const SECTIONS: { name: string; short?: string; first: View; pages: View[] }[] = [
  { name: "Öva MEK", short: "MEK", first: "mek", pages: ["trana", "prov", "dagens", "skapa"] },
  { name: "Öva ord", short: "Ord", first: "ord", pages: ["ordkort", "ordtest", "ordlista"] },
  { name: "Öva läsning", short: "Läs", first: "lasa", pages: ["las", "elf"] },
  { name: "Tävla", first: "tavla", pages: [] },
  { name: "Statistik", first: "framsteg", pages: [] },
];

const viewFromHash = (): View => {
  // A challenge from a friend follows after a slash.
  const name = location.hash.slice(1).split("/")[0];
  return OPEN_VIEWS.some(([id]) => id === name) ? (name as View) : "start";
};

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

const levelOf = (tries: Tries) => (tries.total >= ENOUGH ? decimal(estimate(tries.right, tries.total).score) : null);

/** A shortcut on the start page for someone who has been here before. */
function resume(exam: Session | null, practice: Session | null) {
  const whole = load<Run | null>(PASS_KEY, null, isSavedRun);
  if (isRunning(whole)) return { href: "#helprov", text: `Fortsätt helt provpass ${whole.name}` };
  if (exam && !exam.finishedAt && secondsLeft(exam, Date.now()) > 0) return { href: "#prov", text: `Fortsätt provpass ${exam.exam}` };
  if (runningDuel()) return { href: "#tavla", text: "Fortsätt tävlingen" };
  const due = dueWords(load<Deck>(MEMORY_KEY, {}, isDeck), Date.now()).length;
  if (due) return { href: "#ordkort", text: `Du har ${due} ord att repetera i dag` };
  const answered = practice?.picks.filter((pick) => pick !== null).length ?? 0;
  if (practice && answered && answered < practice.items.length) {
    return { href: "#trana", text: `Fortsätt din omgång, ${answered} av ${practice.items.length} klara` };
  }
  return null;
}

function WordHub() {
  const [deck] = useStored<Deck>(MEMORY_KEY, {}, isDeck);
  const [results] = useStored<WordResults>(WORD_RESULTS_KEY, {});
  const due = dueWords(deck, Date.now()).length;
  return (
    <Hub
      title="Ord"
      lead={`${total.toLocaleString("sv-SE")} svåra ord. Hur vill du öva?`}
      level={levelOf(firstWordTries(results))}
      main={[
        {
          href: "#ordkort",
          title: "Repetera ord",
          text: "Vänd kort i din egen takt. Varje ord kommer tillbaka precis innan du är på väg att glömma det. Börja här om du vill lära dig.",
          action: due ? `Repetera ${due} ord` : "Börja repetera",
          art: <><i /><i className="fill">nitisk</i><i /></>,
        },
        {
          href: "#ordtest",
          title: "Gör ett ordtest",
          text: "Tio ord med fem svarsförslag, som på riktiga provet. Efteråt ser du vad det motsvarar i normerad poäng.",
          action: "Starta testet",
          art: "A–E",
        },
      ]}
      more={[
        WHOLE,
        { href: "#ordlista", title: "Ordlista", text: "Slå upp och läs igenom alla ord." },
        { href: "#tavla", title: "Tävla mot en kompis", text: "Tio ord och tio MEK, samma frågor för er båda." },
      ]}
    />
  );
}

/** Shown in every section, since a whole test has all of them. */
const WHOLE = { href: "#helprov", title: "Gör ett helt provpass", text: "Ord, läsförståelse, MEK och engelska. 40 uppgifter på 55 minuter." };

function ReadingHub() {
  const [results] = useStored<WordResults>(READING_RESULTS_KEY, {});
  const swedish = firstReadingTries(results, "las");
  const english = firstReadingTries(results, "elf");
  return (
    <Hub
      title="Läsförståelse"
      lead="Läs en text och svara på frågor om den. Vilket språk vill du öva?"
      level={levelOf({ right: swedish.right + english.right, total: swedish.total + english.total })}
      main={[
        { href: "#las", title: "Svenska texter", text: "Delprovet Läs. Korta och långa texter om samhälle, kultur och vetenskap, med två eller fyra frågor.", action: "Välj en text", art: "Läs" },
        { href: "#elf", title: "Engelska texter", text: "Delprovet ELF. Långa texter, korta texter och texter med luckor.", action: "Välj en text", art: "ELF" },
      ]}
      more={[WHOLE]}
    />
  );
}

/** The number of the day here, which changes while a page is left open. */
const today = () => new Date().setHours(0, 0, 0, 0);
const onNewDay = (check: () => void) => {
  const timer = setInterval(check, 30_000);
  document.addEventListener("visibilitychange", check);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", check);
  };
};

/** Some links lead to a part of a page, which follows after a slash: #om/repetition. */
const toPart = () => {
  const part = location.hash.startsWith("#om/") && document.getElementById(location.hash.slice(4));
  if (part) part.scrollIntoView({ behavior: "instant" });
  else toTop();
};
const toTop = () => window.scrollTo({ top: 0, behavior: "instant" });

export function App() {
  const [view, setView] = useState(viewFromHash);
  const [challenge, setChallenge] = useState(duelCode);
  const day = useSyncExternalStore(onNewDay, today);
  const [filtering, setFiltering] = useState(false);
  const [progress, setProgress] = useStored("luckan.progress", emptyProgress, isProgress);
  const [filter, setFilter] = useStored<Filter>("luckan.filter", { gaps: 0, level: 0 }, isFilter);
  const [practice, setPractice] = useStored<Session | null>("luckan.practice", null, isSession);
  const [exam, setExam] = useStored<Session | null>("luckan.exam", null, isSession);

  useEffect(() => {
    const show = () => {
      flushSync(() => {
        setView(viewFromHash());
        setChallenge(duelCode());
      });
      toPart();
      document.querySelector("main")?.focus({ preventScroll: true });
    };
    // The new page opens like a gap in the old one, where the browser can animate it.
    const onHash = () => {
      if (!document.startViewTransition || calm()) return show();
      // A new change of page cuts the animation short, which is not an error.
      document.startViewTransition(show).ready.catch(() => {});
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    document.title = view === "start" ? "Luckan, träna inför högskoleprovet" : `${VIEWS[view]} | Luckan`;
  }, [view]);
  useEffect(() => {
    if (view !== "prov") return;
    // A finished test is shown until the visitor leaves it. Another open tab must not take it away.
    return () => setExam((before) => (before?.finishedAt ? null : before));
  }, [view, setExam]);

  const best = (test: MekItem[]) => bestScore(progress, test);
  const examRuns = exam && !exam.finishedAt && secondsLeft(exam, Date.now()) > 0;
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
    const running = load<Session | null>("luckan.exam", null, isSession);
    if (!running || running.finishedAt) return;
    toTop();
    // A test that was opened and left says nothing about the visitor.
    if (running.picks.every((pick) => pick === null)) return setExam(null);
    const done = { ...running, finishedAt: Date.now(), current: 0 };
    setExam(done);
    setProgress((before) => {
      const results = done.items.reduce(
        (all, item, i) => (done.picks[i] === null ? all : recordAnswer(all, item.id, done.picks[i] === item.answer)),
        before,
      );
      const entry = { exam: done.exam ?? 0, score: score(done), seconds: secondsUsed(done), at: done.finishedAt, items: done.items.map(({ id }) => id) };
      return { ...results, exams: [...results.exams, entry] };
    });
  }, [setExam, setProgress]);

  const tries = firstTries(progress);
  const level = levelOf(tries);
  const section = SECTIONS.find(({ first, pages }) => first === view || pages.includes(view));
  const [sound, toggleSound] = useSound();
  const account = useAccount();
  const allItems = useMemo(() => [...BANK, ...progress.mine], [progress.mine]);

  return (
    <>
      <header className={view === "start" ? "top over" : "top"}>
        <a className="brand" href="#start" aria-label="Luckan, till startsidan">
          Luck<i>an</i>
        </a>
        <div className="corner">
          <button type="button" className="sound" aria-pressed={sound} onClick={toggleSound}>
            Ljud {sound ? "på" : "av"}
          </button>
          {SYNC && <a className="sound" href="#konto" aria-current={view === "konto" ? "page" : undefined}>{account ? "Konto" : "Logga in"}</a>}
        </div>
      </header>
      <nav className="dock" aria-label="Huvudmeny">
        <a href="#start" aria-current={view === "start" ? "page" : undefined}>Start</a>
        {SECTIONS.map((entry) => (
          <a key={entry.first} href={`#${entry.first}`} aria-current={view === entry.first ? "page" : entry === section ? "true" : undefined}>
            {entry.short ? <><span className="long">{entry.name}</span><span className="short">{entry.short}</span></> : entry.name}
          </a>
        ))}
      </nav>
      {section?.pages.includes(view) && (
        <nav className="tabs" aria-label={section.name}>
          {section.pages.filter(isOpen).map((id) => (
            <a key={id} href={`#${id}`} aria-current={view === id ? "page" : undefined}>{VIEWS[id]}</a>
          ))}
        </nav>
      )}
      <main key={`${view} ${challenge} ${day}`} tabIndex={-1}>
        {view === "start" && <Home bank={BANK} resume={resume(exam, practice)} />}
        {view === "dagens" && <section className="page"><Daily bank={BANK} onAnswer={answered} /></section>}
        {view === "mek" && (
          <Hub
            title="MEK"
            lead="Fyll luckorna i korta texter. Hur vill du öva?"
            level={level}
            main={[
              {
                href: "#trana",
                title: "Öva i lugn och ro",
                text: "En uppgift i taget. Du får svaret och förklaringen direkt. Börja här om du vill lära dig.",
                action: "Börja öva",
                art: <><i /><i className="fill">MEK</i><i /></>,
              },
              {
                href: "#prov",
                title: "Gör ett provpass",
                text: `Tio uppgifter på åtta minuter, som på riktiga provet. Du får svaren när du har lämnat in. ${EXAMS.length} pass att välja på.`,
                action: examRuns ? `Fortsätt provpass ${exam.exam}` : "Välj provpass",
                art: "8:00",
              },
            ]}
            more={[
              WHOLE,
              { href: "#dagens", title: "Dagens lucka", text: dailyDone() ? "Klar för i dag. En ny kommer vid midnatt." : "En uppgift om dagen, samma för alla." },
              { href: "#tavla", title: "Tävla mot en kompis", text: "Tio ord och tio MEK, samma frågor för er båda." },
              ...(CAN_CREATE ? [{ href: "#skapa", title: "Skapa egna uppgifter", text: "Välj ett ämne, så skriver AI nya uppgifter åt dig." }] : []),
            ]}
          />
        )}
        <Suspense>
        {view === "tavla" && <WithWords>{(words) => (
          <Duel
            code={challenge}
            words={words}
            bank={BANK}
            seen={(id) => id in progress.answers || id in load<WordResults>(WORD_RESULTS_KEY, {}) || id in load<Deck>(MEMORY_KEY, {}, isDeck)}
            onAnswers={(answers) => setProgress((before) => answers.reduce((all, { item, right }) => recordAnswer(all, item.id, right), before))}
          />
        )}</WithWords>}
        {view === "lasa" && <ReadingHub />}
        {(view === "las" || view === "elf" || view === "helprov") && <WithWords>{(words) => <Reading key={view} view={view} words={words} mekTests={EXAMS} />}</WithWords>}
        {view === "ordlista" && <WithWords>{(words) => <WordList cards={words} />}</WithWords>}
        {view === "ord" && <WordHub />}
        {view === "ordkort" && <WithWords>{(words) => <Cards cards={words} />}</WithWords>}
        {view === "ordtest" && <WithWords>{(words) => <OrdTest words={words} />}</WithWords>}
        </Suspense>
        {view === "trana" && practice && (
          <section className="page">
            <div className="heading">
              <h1>Öva i lugn och ro</h1>
              {level && (
                <a className="streak" href="#framsteg">Din nivå <b>ca {level}</b></a>
              )}
              <button type="button" className="quiet narrow" aria-expanded={filtering} onClick={() => setFiltering(!filtering)}>Välj uppgifter</button>
              <div className={filtering ? "filters" : "filters folded"}>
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
              again={() => { newRound(filter); toTop(); }}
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
                  pick={(i, option) => setExam((before) => (before && !before.finishedAt ? { ...before, current: i, picks: before.picks.with(i, option) } : before))}
                  finish={finishExam}
                  leave={() => { setExam(null); toTop(); }}
                  again={() => { setExam(null); toTop(); }}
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
                      <button type="button" onClick={() => { setExam(newSession({ mode: "exam", title: "Svarsformulär", exam: i + 1, items })); toTop(); }}>
                        <b aria-hidden="true">{i + 1}</b>
                        <strong>Provpass {i + 1}</strong>
                        <span>{best(items) >= 0 ? `Bäst: ${best(items)} av 10` : "Inte gjort"}</span>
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

        {view === "framsteg" && <Suspense><WithWords>{(words) => (
          <Stats
            progress={progress}
            items={allItems}
            words={words}
            practise={practise}
            reset={() => setProgress((before) => ({ ...emptyProgress, mine: before.mine }))}
          />
        )}</WithWords></Suspense>}

        {view === "konto" && <Konto />}

        {view === "om" && (
          <section className="page about">
            <h1>Om Luckan</h1>
            <p className="lead">Luckan är en fri övningssida för högskoleprovet. Du övar på hela den verbala delen: svåra ord, läsförståelse på svenska och engelska, och MEK, där man fyller luckor i korta texter. Den har {BANK.length} MEK-uppgifter, 42 texter att läsa och {total.toLocaleString("sv-SE")} ord{CAN_CREATE && ", och kan skapa fler uppgifter"}.</p>
            <h2>Texterna är nyskrivna</h2>
            <p>Alla MEK-uppgifter och alla texter med frågor är skrivna av AI i provets stil. Inga meningar kommer från tidningsartiklar eller gamla högskoleprov, eftersom de texterna kan vara skyddade av upphovsrätt. Exempelmeningarna, synonymerna och {(total - fromExams).toLocaleString("sv-SE")} av orden är också skrivna av AI.</p>
            <h2>{fromExams.toLocaleString("sv-SE")} ord har kommit på riktiga prov</h2>
            <p>De är märkta med vilket prov de kom på. De flesta har kvar provets egna svarsalternativ. Orden och alternativen kommer från tidigare högskoleprov (UHR, <a href="https://www.studera.nu/hogskoleprov/om/forbereda/tidigare/">studera.nu</a>), delvis via SweSAT Synonyms av Yvonne Adesam och Lars Borin, Språkbanken Text, Göteborgs universitet, <a href="https://creativecommons.org/licenses/by/4.0/deed.sv">CC BY 4.0</a>. Urvalet är bearbetat.</p>
            {CAN_CREATE && (
              <>
                <h2>Så kontrolleras nya uppgifter</h2>
                <p>Varje uppgift som skapas på sidan löses av ett separat AI-anrop som inte får se facit. Om svaret blir ett annat, eller om fler än ett förslag går att försvara, kastas uppgiften.</p>
              </>
            )}
            <h2>Det här vet vi inte</h2>
            <p>Uppgifterna är inte utprövade på provdeltagare. Nivåerna lätt, medel och svår är en bedömning, så de kan vara lättare eller svårare än de riktiga. Hittar du ett fel har du troligen rätt.</p>
            <h2 id="repetition">Så fungerar repetitionen</h2>
            <p>Mycket av det du pluggar in kvällen före ett prov är borta några veckor senare. Det som sitter är det du har repeterat flera gånger, med allt längre mellanrum. Därför bestämmer Luckan när varje ord ska komma tillbaka. Ord du missar kommer snart igen, och ord du kan dyker upp allt mer sällan. Då går tiden till det du håller på att glömma.</p>
            <p>Ett vanligt råd är att repetera glosor efter en dag, tre dagar och en vecka, lika för alla ord. Här får varje ord i stället ett eget schema som ändras efter hur du svarar. Samma metod, FSRS, går att välja i Anki, ett av de mest kända programmen för ordkort. Så här kan det se ut för två ord:</p>
            <ul className="rhythm">
              <li><b>Ett ord du minns varje gång</b><span>kommer tillbaka efter 2 dagar, sedan 11 dagar och sedan en och en halv månad.</span></li>
              <li><b>Ett ord du glömde två gånger i början</b><span>kommer tillbaka efter 1 dag, sedan 2, 3 och 6 dagar.</span></li>
            </ul>
            <p>Säg alltid först vad ordet betyder och vänd sedan kortet. Att försöka minnas själv lär dig mer än att bara läsa svaret en gång till. Har du valt en provdag kommer varje ord tillbaka en sista gång under de två veckorna före provet.</p>
            <p>Varje ord har också en nivå. <b>Ny</b> har du inte sett än, <b>Övar</b> håller du på med, <b>Kan</b> klarar sig minst en dag och <b>Sitter</b> väntas du minnas i minst tre veckor. Därför kan inget ord sitta redan första dagen. Glömmer du ett ord går det tillbaka till Övar.</p>
            <details>
              <summary>Läs mer om metoden</summary>
              <p>FSRS är öppen för alla att använda. I <a href="https://docs.ankiweb.net/faqs/what-spaced-repetition-algorithm">Anki</a> finns även den äldre metoden SM-2. Den räknar med enklare regler från 1980-talet, medan FSRS är utprovad på svaren från tusentals Anki-användare.</p>
              <p>FSRS uppskattar hur stor chans du har att minnas varje ord just nu. När chansen har sjunkit till 90 procent visas ordet igen. I en <a href="https://expertium.github.io/Benchmark.html">jämförelse på 350 miljoner repetitioner</a> gissade FSRS bättre än SM-2 för nästan alla användare. Där hade FSRS anpassats efter varje persons tidigare svar. Luckan använder grundinställningen, som är lika för alla från början. Den som skapade FSRS har varit med och gjort jämförelsen.</p>
              <p>Att det hjälper att försöka minnas och att sprida ut övningen har starkt stöd i forskningen. Här finns <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC10950551">en genomgång</a>.</p>
            </details>
            <h2>Så räknas den normerade poängen</h2>
            <p>Vi tar din andel rätt, räknar om den till antal rätt av 80 och läser av UHR:s tabell för verbala delen från senaste provet. Det finns ingen officiell tabell för bara ord eller bara MEK, så poängen är en uppskattning. Bara första gången du ser en uppgift eller ett ord i ordtestet räknas i din nivå.</p>
            {SYNC ? (
              <>
                <h2>Det här sparar vi om dig</h2>
                <p>När du börjar öva sparas dina svar, dina resultat och dina inställningar, för att du ska kunna fortsätta där du var. De finns i din webbläsare och på en server inom EU hos Cloudflare, som driver servern åt oss. En kaka som bara används till detta känner igen din webbläsare. Skapar du ett konto sparas också namnet du väljer och en omräknad form av lösenordet, som inte går att läsa.</p>
                <p>Vi har ingen reklam, spårar dig inte och lämnar inte ut något. Vi räknar hur många som övar varje dag, men inte vilka. Det du inte har använt på två år raderas av sig självt, och du kan radera allt när du vill under <a href="#konto">Konto</a>. Där ser du också om du är inloggad.</p>
              </>
            ) : (
              <>
                <h2>Dina svar stannar hos dig</h2>
                <p>Resultaten sparas bara i din webbläsare. Safari kan ta bort dem om du inte öppnar sidan på en vecka. Under <a href="#framsteg">Statistik</a> kan du spara en kopia.{CAN_CREATE && " När du skapar uppgifter skickas ämnet du skriver till en AI-tjänst."}</p>
              </>
            )}
            {SYNC && CAN_CREATE && <p>När du skapar uppgifter skickas ämnet du skriver till en AI-tjänst.</p>}
            <p>När du tävlar mot en kompis finns frågorna, resultaten och namnet du skrev i själva länken. Inget skickas till oss, men den som får länken kan se det.</p>
            <p>Luckan är ett fristående projekt utan koppling till UHR. Riktiga prov finns på <a href="https://www.studera.nu/hogskoleprov/om/forbereda/tidigare/">studera.nu</a>.</p>
          </section>
        )}
      </main>
      <Fresh />
      <footer className="foot">
        {view === "start" && <a className="sign" href="#mek" aria-label="Börja öva">Luck<i>an</i></a>}
        <div>
          <nav aria-label="Sidfot">
            <a href="#mek">Öva MEK</a>
            <a href="#ord">Öva ord</a>
            <a href="#lasa">Öva läsning</a>
            <a href="#helprov">Helt provpass</a>
            <a href="#tavla">Tävla mot en kompis</a>
            <a href="#om">Om Luckan</a>
            <a href="https://www.studera.nu/hogskoleprov/">Högskoleprovet på studera.nu</a>
          </nav>
        </div>
      </footer>
    </>
  );
}

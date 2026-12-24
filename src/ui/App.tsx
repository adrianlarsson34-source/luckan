import { DayWordMenu } from "./DailyWord.tsx";
import { Leaders } from "./Leaders.tsx";
import { GoalPage } from "./ExamDay.tsx";
import { Moon, Speaker, Sun } from "./Icons.tsx";
import { Name } from "./Name";
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { decimal, estimate } from "../core/scale.ts";
import { abilityOf, ADAPTED, suited } from "../core/adapt.ts";
import { buildExams, EXAM_PATTERN, EXAM_SECONDS, gapCount, LIKE_EXAM, likeExam, optionOrders } from "../core/exam.ts";
import { dueWords, finishedToday, type Deck } from "../core/memory.ts";
import { wentBack } from "./back.ts";
import { Broken } from "./Broken.tsx";
import { countAnswers, useStudyTime } from "./days.ts";
import { lapName } from "../core/queue.ts";
import { shuffle } from "../core/random.ts";
import type { MekItem } from "../core/types.ts";
import type { WordResults } from "../core/words.ts";
import rawBank from "../data/bank.json";
import { Cards } from "./Cards.tsx";
import { Create } from "./Create.tsx";
import { Daily, dailyDone } from "./Daily.tsx";
import { Duel, duelCode, runningDuel } from "./Duel.tsx";
import { Fresh } from "./Fresh.tsx";
import { COUNT, Setup } from "./Setup.tsx";
import { Privacy, Terms } from "./Privacy.tsx";
import { CONTACT } from "./share.ts";
import { Solving, Studying, Timing } from "./Advice.tsx";
import { Guide } from "./Guide.tsx";
import { Leave, LEAVE_PLACE } from "./Leave.tsx";
import { Home } from "./Home.tsx";
import { calm } from "./motion.ts";
import { How } from "./How.tsx";
import { Hub } from "./Hub.tsx";
import { Konto } from "./Konto.tsx";
import { Loading } from "./Loading.tsx";
import { Drop, QUANT_PARTS, Verbal, VERBAL_PARTS } from "./Menu.tsx";
import { OrdTest } from "./OrdTest.tsx";
import { Pairs } from "./Pairs.tsx";
import { PartsPage } from "./Parts.tsx";
import { isComplete, isSession, newSession, score, secondsLeft, secondsUsed, type Session } from "./session.ts";
import { Sheet } from "./Sheet.tsx";
import { firstReadingTries, isRunning, isSavedRun, PASS_KEY, READING_RESULTS_KEY, type Run } from "./run.ts";
import { Quant } from "./Quant.tsx";
import { Remark } from "./Remark.tsx";
import { useSound } from "./sound.ts";
import { useTheme } from "./theme.ts";
import { Stats } from "./Stats.tsx";
import { Study } from "./Study.tsx";
import { SYNC, useAccount } from "./sync.ts";
import { WeekPage } from "./Week.tsx";
import { useHistory } from "./Weekly.tsx";
import { Why } from "./Why.tsx";
import { WordList } from "./WordList.tsx";
import { repeatWordsFrom, WithWords } from "./words.tsx";
import { fromExams, total } from "virtual:front";
import { useTime } from "./Pace.tsx";
import { PaceSelect, usePace } from "./ExamDay.tsx";
import { bestScore, isFilter, isProgress, type Filter, load, emptyProgress, ENOUGH, firstTries, firstWordTries, isDeck, MEMORY_KEY, recordAnswer, useStored, WORD_RESULTS_KEY, type Progress, type Tries } from "./store.ts";

const BANK = rawBank as MekItem[];
const EXAMS = buildExams(BANK);
const LIKEST = new Set(BANK.slice(LIKE_EXAM).map(({ id }) => id));
/** The tests in the order they are shown, with those most like the exam first. The numbers never change. */
const SHOWN_EXAMS = EXAMS.map((items, i) => ({ items, i })).sort((a, b) => Number(LIKEST.has(b.items[0]!.id)) - Number(LIKEST.has(a.items[0]!.id)) || a.i - b.i);
const ROUND = 10;
/** A new version of the site may have replaced the file while the page was open. */
const English = lazy(() => import("./English.tsx").catch(() => ({ default: () => <p className="page">Sidan kunde inte öppnas. Ladda om och försök igen.</p> })));
const Reading = lazy(() => import("./Reading.tsx").catch(() => ({ default: () => <p className="page">Sidan kunde inte öppnas. Ladda om och försök igen.</p> })));
const Provpass = lazy(() => import("./Provpass.tsx").catch(() => ({ default: () => <p className="page">Sidan kunde inte öppnas. Ladda om och försök igen.</p> })));
const Misses = lazy(() => import("./Misses.tsx").catch(() => ({ default: () => <p className="page">Sidan kunde inte öppnas. Ladda om och försök igen.</p> })));
const Quick = lazy(() => import("./Quick.tsx").catch(() => ({ default: () => <p className="page">Sidan kunde inte öppnas. Ladda om och försök igen.</p> })));
const VIEWS = { start: "Start", verbal: "Verbala delen", kvant: "Kvantitativa delen", provpass: "Provpass", mek: "MEK", trana: "Öva", omgang: "Öva", prov: "MEK-pass", dagens: "Dagens lucka", skapa: "Skapa", ord: "Ord", ordkort: "Ordkort", ordtest: "Ordtest", ordlista: "Ordlista", ordled: "Ordled", ordpar: "Ordpar", lasa: "Läsförståelse", las: "Svenska", elf: "Engelska", engelska: "Engelska ord", helprov: "Helt provpass", fem: "Öva 5 minuter", tavla: "Utmana en kompis", topplista: "Topplista", framsteg: "Resultat", mal: "Mål", veckan: "Veckan", studietid: "Studietid", fel: "Dina fel", felomgang: "Dina fel", konto: "Konto", uppgifter: "Lös uppgifterna", tiden: "Tiden", plugga: "Plugga", provguide: "Provdagen", "sa-funkar": "Så funkar det", om: "Om", integritet: "Integritetspolicy", villkor: "Användarvillkor" } as const;
type View = keyof typeof VIEWS;

/** The generator needs either our server or a host page that provides a model. */
const CAN_CREATE = Boolean(import.meta.env.VITE_GENERATOR_API || window.claude?.use);
const OPEN_VIEWS = Object.entries(VIEWS).filter(([id]) => (id !== "skapa" || CAN_CREATE) && (!["topplista", "konto", "integritet", "villkor"].includes(id) || SYNC));
const isOpen = (view: View) => OPEN_VIEWS.some(([id]) => id === view);

/** Pages in the same section share a row of tabs. The sections of the verbal part are together in the menu, see Menu.tsx. */
const SECTIONS: { name: string; part?: "verbal"; first: View; pages: View[] }[] = [
  { name: "MEK", part: "verbal", first: "mek", pages: ["trana", "prov", "dagens", "skapa"] },
  { name: "Ord", part: "verbal", first: "ord", pages: ["ordkort", "ordtest", "ordlista", "ordled", "ordpar"] },
  { name: "Läsning", part: "verbal", first: "lasa", pages: ["las", "elf", "engelska"] },
  { name: "Tävla", first: "tavla", pages: ["tavla", "topplista"] },
  { name: "Statistik", first: "framsteg", pages: ["framsteg", "mal", "veckan", "studietid", "fel"] },
  { name: "Tips", first: "uppgifter", pages: ["uppgifter", "tiden", "plugga", "provguide"] },
];

/** Where the time counts as practice. */
const PRACTISING: readonly View[] = ["omgang", "prov", "dagens", "ordkort", "ordtest", "ordpar", "ordled", "las", "elf", "engelska", "helprov", "fem", "provpass", "tavla", "felomgang"];
/** Leads to a round with questions that were missed. */
const AGAIN = "#omgang/missade";
const READING: readonly View[] = ["las", "elf"];
/** Changing between the pages of one of these should be calm, so there it happens at once. */
const CALM: readonly (readonly View[])[] = [["framsteg", "mal", "veckan", "studietid", "fel"], ["uppgifter", "tiden", "plugga", "provguide"]];

const viewFromHash = (): View => {
  // A challenge from a friend follows after a slash.
  const name = location.hash.slice(1).split("/")[0];
  return OPEN_VIEWS.some(([id]) => id === name) ? (name as View) : "start";
};

/** The questions that fit what the visitor has chosen: unseen ones first, with those most like the exam before the others, then missed ones, then the rest. */
function ranked(progress: Progress, { gaps, level, missed }: Filter): MekItem[] {
  // The first round is for getting to know the task.
  const experienced = Object.keys(progress.answers).length > 0;
  const rank = (item: MekItem) => {
    const answer = progress.answers[item.id];
    return !answer ? (experienced && LIKEST.has(item.id) ? 0 : 1) : answer.last ? 3 : 2;
  };
  return shuffle([...BANK, ...progress.mine])
    .filter((item) => (!gaps || gapCount(item) === gaps) && (!level || level === ADAPTED || item.level === level) && (!missed || progress.answers[item.id]?.last === false))
    .sort((a, b) => rank(a) - rank(b));
}

/** First answers say most about how good someone is. */
const earlier = ({ answers, mine }: Progress) => [...BANK, ...mine].flatMap((item) => (answers[item.id] ? [{ item, right: answers[item.id]!.first ?? answers[item.id]!.last }] : []));

/** The questions for the ones left in a round, after how the round has gone. New questions go before old ones. */
function adapt(progress: Progress, filter: Filter, done: Session["items"], picks: Session["picks"], count: number): MekItem[] {
  const answered = done.flatMap((item, i) => (picks[i] === null ? [] : [{ item, right: picks[i] === item.answer }]));
  const used = new Set(answered.map(({ item }) => item.id));
  const free = ranked(progress, filter).filter(({ id }) => !used.has(id));
  const fresh = free.filter(({ id }) => !progress.answers[id]);
  const ability = abilityOf(earlier(progress).filter(({ item }) => !used.has(item.id)), answered);
  return likeExam(suited(fresh.length >= FRESH ? fresh : free, ability), count, done.length);
}
/** With fewer new questions than this, old ones may suit better. */
const FRESH = 40;

function pickRound(progress: Progress, filter: Filter): MekItem[] {
  if (filter.level === ADAPTED && !filter.missed) return adapt(progress, filter, [], [], filter.count ?? COUNT);
  const all = ranked(progress, filter);
  // Someone may have answered all the missed ones right since then.
  const picked = (all.length ? all : ranked(progress, { ...filter, missed: false })).slice(0, filter.count ?? COUNT);
  // The very first round starts with the easiest questions.
  return Object.keys(progress.answers).length ? picked : picked.sort((a, b) => a.level - b.level || gapCount(a) - gapCount(b));
}

const practiceRound = (items: MekItem[], title: string) => newSession({ mode: "practice", title, items });

const levelOf = (tries: Tries) => (tries.total >= ENOUGH ? decimal(estimate(tries.right, tries.total).score) : null);

/** A shortcut on the start page for someone who has been here before. */
function resume(exam: Session | null, practice: Session | null) {
  const whole = load<Run | null>(PASS_KEY, null, isSavedRun);
  if (isRunning(whole)) return { href: "#helprov", text: `Fortsätt helt provpass ${whole.name}` };
  if (exam && !exam.finishedAt && secondsLeft(exam, Date.now()) > 0) return { href: "#prov", text: exam.exam ? `Fortsätt MEK-pass ${exam.exam}` : "Fortsätt ditt MEK-pass" };
  if (runningDuel()) return { href: "#tavla", text: "Fortsätt tävlingen" };
  return unfinished(practice);
}

/** The way back to a round that was left half done. */
function unfinished(practice: Session | null) {
  const answered = practice?.picks.filter((pick) => pick !== null).length ?? 0;
  return practice && answered && answered < practice.items.length ? { href: "#omgang", text: `Fortsätt din omgång, ${answered} av ${practice.items.length} klara` } : null;
}

function WordHub() {
  const [deck] = useStored<Deck>(MEMORY_KEY, {}, isDeck);
  const [results] = useStored<WordResults>(WORD_RESULTS_KEY, {});
  const due = dueWords(deck, Date.now()).length;
  const { pace } = usePace(total, deck);
  const finished = finishedToday(deck, Date.now()).length;
  return (
    <Hub
      title="Ord"
      lead={`${total.toLocaleString("sv-SE")} svåra ord. Hur vill du öva?`}
      goal={(
        <div className="word-goal">
          <span><b>{Math.min(finished, pace)} av {pace}</b> ord klara i dag</span>
          <label>Mål per dag <PaceSelect available={total} deck={deck} /></label>
        </div>
      )}
      level={levelOf(firstWordTries(results))}
      main={[
        {
          href: "#ordkort",
          title: "Repetera ord",
          text: "Vänd kort i din egen takt. Varje ord kommer tillbaka strax innan du riskerar att glömma det. Börja här om du vill lära dig.",
          action: due ? lapName(due) : "Börja repetera",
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
      why={<Why title="Varför just de här orden?" part="orden">{fromExams.toLocaleString("sv-SE")} av dem har kommit på riktiga högskoleprov, och dem får du först. De flesta av de andra är valda för att likna dem: ovanliga, men inte alltför ovanliga.</Why>}
      more={[
        WHOLE,
        { href: "#ordled", title: "Ordled", text: "Lär dig delarna som svåra ord är byggda av, så kan du lista ut fler." },
        { href: "#ordpar", title: "Ordpar", text: "Ord som är lätta att blanda ihop. Vilket passar i meningen?" },
        { href: "#ordlista", title: "Ordlista", text: "Slå upp och läs igenom alla ord." },
        { href: "#tavla", title: "Tävla mot en kompis", text: "Tio ord och tio MEK, samma frågor för er båda." },
      ]}
    />
  );
}

/** Shown in every section, since a whole test has all of them. */
const WHOLE = { href: "#helprov", title: "Gör ett helt provpass", text: "Ord, läsförståelse, MEK och engelska. 40 uppgifter på 55 minuter." };
const GUIDE = { href: "#uppgifter", title: "Tips", text: "Så löser du uppgifterna, delar upp tiden och pluggar till provet." };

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
      why={<Why title="Varför visar vi stället i texten?" part="forklaringar">På provet ska svaret ha stöd i texten. Därför ser du efter varje fråga var stödet finns, och varför de andra svaren faller.</Why>}
      more={[{ href: "#engelska", title: "Engelska ord", text: "Ord som ofta avgör om man hänger med i texterna i ELF. Tio åt gången." }, WHOLE, GUIDE]}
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

/** Some links lead to a part of a page, which follows after a slash: #sa-funkar/repetition, #verbal/i-dag. */
const toPart = () => {
  const [view, name] = location.hash.slice(1).split("/");
  const part = ["sa-funkar", "provguide", "start"].includes(view!) && name && document.getElementById(name);
  if (part) part.scrollIntoView({ behavior: "instant" });
  else toTop();
};
const toTop = () => window.scrollTo({ top: 0, behavior: "instant" });

export function App() {
  const [view, setView] = useState(viewFromHash);
  const [challenge, setChallenge] = useState(duelCode);
  const day = useSyncExternalStore(onNewDay, today);
  useStudyTime(PRACTISING.includes(view));
  const [progress, setProgress] = useStored("luckan.progress", emptyProgress, isProgress);
  useHistory(progress);
  const [filter, setFilter] = useStored<Filter>("luckan.filter", { gaps: 0, level: 0 }, isFilter);
  const [practice, setPractice] = useStored<Session | null>("luckan.practice", null, isSession);
  const [exam, setExam] = useStored<Session | null>("luckan.exam", null, isSession);

  // Someone may come straight to a part of a page through a link. After a reload the browser has already gone back to the right place.
  useEffect(() => {
    if (!scrollY) toPart();
  }, []);

  useEffect(() => {
    let shown = -Infinity;
    let moving: ViewTransition | null = null;
    /** The animation a press landed on. */
    let pressed: ViewTransition | null = null;
    const show = () => {
      shown = performance.now();
      flushSync(() => {
        setView(viewFromHash());
        setChallenge(duelCode());
      });
      toPart();
      document.querySelector("main")?.focus({ preventScroll: true });
    };
    // The new page opens like a gap in the old one, where the browser can animate it.
    let from = viewFromHash();
    const onHash = () => {
      const [old, next] = [from, viewFromHash()];
      from = next;
      // Opening or closing a text stays on the same page, which takes care of it.
      if (old === next && READING.includes(next)) return;
      if (!document.startViewTransition || calm() || CALM.some((pages) => pages.includes(old) && pages.includes(next))) return show();
      // A new change of page cuts the animation short, which is not an error.
      const opening = document.startViewTransition(show);
      moving = opening;
      opening.ready.catch(() => {});
      void opening.finished.finally(() => { if (moving === opening) moving = null; });
    };
    // A click that was meant for the old page is left out: before anyone can have seen the new one, or the second half
    // of a double click. Any other click works while the page opens. The browser gives those to the document itself,
    // since the animation lies on top, so they are passed on to what is under the pointer.
    const onClick = (event: MouseEvent) => {
      const since = event.timeStamp - shown;
      if (event.detail > 0 && since < (event.detail > 1 ? 600 : 150)) {
        event.preventDefault();
        event.stopPropagation();
      } else if (pressed && event.target === document.documentElement) {
        const { clientX, clientY } = event;
        pressed.skipTransition();
        void pressed.finished.then(() => document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>("a, button, label, summary")?.click());
      }
      pressed = null;
    };
    const onPress = () => { pressed = moving; };
    window.addEventListener("hashchange", onHash);
    window.addEventListener("pointerdown", onPress, true);
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("pointerdown", onPress, true);
      window.removeEventListener("click", onClick, true);
    };
  }, []);

  useEffect(() => {
    document.title = view === "start" ? "Axiom, träna inför högskoleprovet" : `${view === "framsteg" ? "Statistik" : VIEWS[view]} | Axiom`;
  }, [view]);
  const [look, setLook] = useState(false);
  useEffect(() => {
    if (view !== "prov") return;
    // A test that is handed in is kept, so that the visitor can come back to the answers, but it does not open by itself.
    return () => setLook(false);
  }, [view]);

  const best = (test: MekItem[]) => bestScore(progress, test);
  const examRuns = exam && !exam.finishedAt && secondsLeft(exam, Date.now()) > 0;
  const newRound = useCallback(
    (wanted: Filter) => setPractice({ ...practiceRound(pickRound(progress, wanted), "Övning"), ...(wanted.level === ADAPTED && !wanted.missed && { adapted: true }) }),
    [progress, setPractice],
  );
  useEffect(() => {
    if (!practice) newRound(filter);
  }, [practice, filter, newRound]);

  // Whoever comes back wants new questions, not the round that was finished last time.
  useLayoutEffect(() => {
    if (view === "omgang" && practice && isComplete(practice) && !wentBack()) newRound(filter);
  }, [view]);

  const answered = (item: MekItem, right: boolean) => {
    countAnswers();
    setProgress((before) => recordAnswer(before, item.id, right));
    if (!right) void repeatWordsFrom([item]);
  };

  const practise = (items: MekItem[]) => {
    setPractice(practiceRound(shuffle(items).slice(0, ROUND), "Övning"));
    location.hash = "omgang";
  };

  /** Questions that were wrong the last time they were answered. */
  const missed = useMemo(() => [...BANK, ...progress.mine].filter(({ id }) => progress.answers[id]?.last === false), [progress]);
  useLayoutEffect(() => {
    if (location.hash !== AGAIN) return;
    history.replaceState(history.state, "", "#omgang");
    if (missed.length) practise(missed);
    // Only on the way in. A question that is answered right now leaves the list, but stays in the round.
  }, [view]);

  const pickPractice = (i: number, option: number) => {
    if (!practice || practice.picks[i] !== null) return;
    const item = practice.items[i]!;
    const picks = practice.picks.with(i, option);
    // Only the ones after this can be changed. The visitor has already seen the others.
    const later = practice.adapted && picks.slice(i + 1).every((pick) => pick === null) ? practice.items.length - i - 1 : 0;
    const next = later ? adapt(progress, filter, practice.items.slice(0, i + 1), picks, later) : [];
    setPractice(next.length && next.length === later
      ? { ...practice, picks, items: [...practice.items.slice(0, i + 1), ...next], orders: [...practice.orders.slice(0, i + 1), ...optionOrders(next)] }
      : { ...practice, picks });
    answered(item, option === item.answer);
  };

  /** A test with the questions and the time the visitor has chosen. */
  const startOwn = () => {
    const adapted = filter.level === ADAPTED && !filter.missed;
    const all = adapted ? adapt(progress, filter, [], [], BANK.length) : ranked(progress, filter);
    const count = filter.count ?? COUNT;
    const items = filter.gaps ? all.slice(0, count) : likeExam(all, count);
    setExam(newSession({ mode: "exam", title: "Svarsformulär", items, seconds: Math.round((items.length * EXAM_SECONDS * (filter.pace === 0 ? 0 : times)) / EXAM_PATTERN.length) }));
    setLook(true);
    toTop();
  };

  const finishExam = useCallback(() => {
    const running = load<Session | null>("luckan.exam", null, isSession);
    if (!running || running.finishedAt) return;
    toTop();
    // A test that was opened and left says nothing about the visitor.
    if (running.picks.every((pick) => pick === null)) return setExam(null);
    const done = { ...running, finishedAt: Date.now(), current: 0 };
    setExam(done);
    setLook(true);
    countAnswers(done.picks.filter((pick) => pick !== null).length);
    void repeatWordsFrom(done.items.filter((item, i) => done.picks[i] !== null && done.picks[i] !== item.answer));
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
  const tab = view === "omgang" ? "trana" : view === "felomgang" ? "fel" : view;
  const left = unfinished(practice);
  const found = useMemo(() => ranked(progress, filter).length, [progress, filter]);
  const section = SECTIONS.find(({ first, pages }) => first === view || pages.includes(tab));
  const [sound, toggleSound] = useSound();
  const [theme, toggleTheme] = useTheme();
  const { times } = useTime();
  const account = useAccount();
  const allItems = useMemo(() => [...BANK, ...progress.mine], [progress.mine]);

  return (
    <>
      <header className="top">
        <a className="brand" href="#start" aria-label="Axiom, till startsidan"><Name /></a>
        <nav className="dock" aria-label="Huvudmeny">
          <a href="#start" aria-current={view === "start" ? "page" : undefined}><i className="bead" aria-hidden="true" />Start</a>
          <Drop href="#verbal" name="Verbalt" short="Verbalt" current={view === "verbal" ? "page" : section?.part || view === "helprov" || view === "fem" ? "true" : undefined} groups={VERBAL_PARTS} />
          <Drop href="#kvant" name="Kvantitativt" short="Kvant" current={view === "kvant" ? "page" : undefined} groups={[{ title: "Fyra delprov", href: "#kvant", entries: QUANT_PARTS }]} />
          <a href="#provpass" aria-current={view === "provpass" ? "page" : undefined}><span className="long">Provpass</span><span className="short">Prov</span></a>
          {SECTIONS.filter(({ part }) => !part).map((entry) => (
            <a key={entry.first} href={`#${entry.first}`} aria-current={view === entry.first ? "page" : entry === section ? "true" : undefined}>{entry.name}</a>
          ))}
        </nav>
        {!PRACTISING.includes(view) && <DayWordMenu />}
        <div className="corner">
          <span id={LEAVE_PLACE} />
          <button type="button" className="sound" onClick={toggleTheme} aria-label={theme === "dark" ? "Byt till ljus bakgrund" : "Byt till mörk bakgrund"} title={theme === "dark" ? "Ljust" : "Mörkt"}>{theme === "dark" ? <Sun /> : <Moon />}</button>
          <button type="button" className="sound noise" aria-label="Ljud" title={sound ? "Ljudet är på" : "Ljudet är av"} aria-pressed={sound} onClick={toggleSound}><Speaker on={sound} /></button>
          {SYNC && <a className={account ? "sound" : "sound join"} href="#konto" aria-current={view === "konto" ? "page" : undefined}>{account ? "Konto" : "Skapa konto"}</a>}
        </div>
      </header>
      {section?.pages.includes(tab) && (
        <nav className="tabs" aria-label={section.name}>
          {section.pages.filter(isOpen).map((id) => (
            <a key={id} href={`#${id}`} aria-current={view === id ? "page" : tab === id ? "true" : undefined}>{VIEWS[id]}</a>
          ))}
        </nav>
      )}
      <main key={`${view} ${challenge} ${day}`} tabIndex={-1}><Broken>
        {view === "start" && <Home bank={BANK} progress={progress} resume={resume(exam, practice)} theme={theme} />}
        {view === "verbal" && <Verbal progress={progress} />}
        {view === "kvant" && <Quant />}
        {view === "dagens" && <section className="page"><Leave to="#mek" /><Daily bank={BANK} onAnswer={answered} /></section>}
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
                action: "Välj uppgifter",
                art: <><i /><i className="fill">MEK</i><i /></>,
              },
              {
                href: "#prov",
                title: "Gör ett MEK-pass",
                text: `På tid, som på riktiga provet. Du får svaren när du har lämnat in. ${EXAMS.length} färdiga pass, eller sätt ihop ett eget.`,
                action: examRuns ? (exam.exam ? `Fortsätt MEK-pass ${exam.exam}` : "Fortsätt ditt MEK-pass") : "Välj MEK-pass",
                art: "8:00",
              },
            ]}
            why={<Why title="Varför är flera förslag nästan rätt?" part="forklaringar">Så är det på provet. Därför får du veta varför varje förslag passar eller inte, och svåra ord från uppgifter du missar läggs bland dina repetitioner.</Why>}
            more={[
              ...(missed.length ? [{ href: AGAIN, title: "Gör om det du missade", text: missed.length === 1 ? "En uppgift som blev fel senast." : `${missed.length} uppgifter som blev fel senast.` }] : []),
              WHOLE,
              GUIDE,
              { href: "#dagens", title: "Dagens lucka", text: dailyDone() ? "Klar för i dag. En ny kommer vid midnatt." : "En uppgift om dagen, samma för alla." },
              { href: "#tavla", title: "Tävla mot en kompis", text: "Tio ord och tio MEK, samma frågor för er båda." },
              ...(CAN_CREATE ? [{ href: "#skapa", title: "Skapa egna uppgifter", text: "Välj ett ämne, så skriver AI nya uppgifter åt dig." }] : []),
            ]}
          />
        )}
        <Suspense fallback={<Loading />}>
          {view === "provpass" && <Provpass />}
        {view === "topplista" && <Leaders />}
        {view === "tavla" && <WithWords all>{(words) => (
          <Duel
            code={challenge}
            words={words}
            bank={BANK}
            seen={(id) => id in progress.answers || id in load<WordResults>(WORD_RESULTS_KEY, {}) || id in load<Deck>(MEMORY_KEY, {}, isDeck)}
            onAnswers={(answers) => {
              countAnswers(answers.length);
              setProgress((before) => answers.reduce((all, { item, right }) => recordAnswer(all, item.id, right), before));
              void repeatWordsFrom(answers.filter(({ right }) => !right).map(({ item }) => item));
            }}
          />
        )}</WithWords>}
        {view === "lasa" && <ReadingHub />}
        {(view === "las" || view === "elf" || view === "helprov") && <WithWords>{(words) => <Reading key={view} view={view} words={words} mekTests={EXAMS} />}</WithWords>}
        {view === "fem" && <WithWords>{(words) => <Quick words={words} items={allItems} answers={progress.answers} />}</WithWords>}
        {view === "ordlista" && <WithWords>{(words) => <WordList cards={words} />}</WithWords>}
        {view === "engelska" && <><Leave to="#lasa" /><English /></>}
        {view === "ordpar" && <><Leave to="#ord" /><WithWords>{(words) => <Pairs words={words} />}</WithWords></>}
        {view === "ordled" && <WithWords>{(words) => <PartsPage words={words} />}</WithWords>}
        {view === "ord" && <WordHub />}
        {view === "ordkort" && <><Leave to="#ord" /><WithWords>{(words) => <Cards cards={words} items={allItems} answers={progress.answers} />}</WithWords></>}
        {view === "ordtest" && <><Leave to="#ord" /><WithWords>{(words) => <OrdTest words={words} />}</WithWords></>}
        </Suspense>
        {view === "trana" && (
          <section className="page">
            <h1>Öva i lugn och ro</h1>
            <p className="lead">Svar och förklaring direkt efter varje uppgift.</p>
            {left && <div className="go"><a className="main sun" href={left.href}>{left.text}</a></div>}
            <Setup filter={filter} set={setFilter} found={found} missed={missed.length} start={() => { newRound(filter); location.hash = "omgang"; }} />
          </section>
        )}
        {view === "omgang" && practice && (
          <section className="page at-work">
            <Leave to="#trana" />
            <div className="heading bare">
              <h1>Öva i lugn och ro</h1>
              {level && (
                <a className="streak" href="#framsteg">Din nivå <b>ca {level}</b></a>
              )}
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
          <section className={exam && (!exam.finishedAt || look) ? "page at-work" : "page"}>
            {exam && (!exam.finishedAt || look) ? (
              <>
                <h1>{exam.exam ? `MEK-pass ${exam.exam}` : "Ditt MEK-pass"}</h1>
                <Sheet
                  session={exam}
                  go={(current) => setExam({ ...exam, current })}
                  pick={(i, option) => setExam((before) => (before && !before.finishedAt ? { ...before, current: i, picks: before.picks.with(i, option) } : before))}
                  finish={finishExam}
                  leave={() => { setExam(null); toTop(); }}
                  again={() => { setLook(false); toTop(); }}
                  againLabel="Välj nytt pass"
                />
              </>
            ) : (
              <>
                <h1>MEK-pass på tid</h1>
                <p className="lead">Sätt ihop ett eget pass, eller välj ett färdigt längre ner. Svaren visas när du har lämnat in.</p>
                {exam?.finishedAt && <div className="go"><button type="button" className="quiet" onClick={() => { setLook(true); toTop(); }}>Se svaren från {exam.exam ? `MEK-pass ${exam.exam}` : "ditt senaste pass"} igen</button></div>}
                <Setup timed filter={filter} set={setFilter} found={found} missed={missed.length} start={startOwn} />
                <h2 className="ready">Färdiga pass</h2>
                <p>Tio uppgifter på åtta minuter, med lika många luckor per uppgift som i provet hösten 2024. De sex första är nyast. De är skrivna efter en jämförelse med riktiga uppgifter och är tänkta att vara svårare än de andra.</p>
                <ul className="tests">
                  {SHOWN_EXAMS.map(({ items, i }) => (
                    <li key={i}>
                      <button type="button" onClick={() => { setExam(newSession({ mode: "exam", title: "Svarsformulär", exam: i + 1, items, seconds: Math.round(EXAM_SECONDS * times) })); setLook(true); toTop(); }}>
                        <b aria-hidden="true">{i + 1}</b>
                        <strong>MEK-pass {i + 1}</strong>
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

        {view === "mal" && <Suspense fallback={<Loading />}><WithWords>{(words) => <GoalPage words={words} />}</WithWords></Suspense>}
        {view === "veckan" && <WeekPage progress={progress} />}
        {(view === "fel" || view === "felomgang") && <Suspense fallback={<Loading />}><WithWords>{(words) => <Misses words={words} items={allItems} answers={progress.answers} playing={view === "felomgang"} />}</WithWords></Suspense>}
        {view === "studietid" && <Study progress={progress} />}
        {view === "framsteg" && <Suspense fallback={<Loading />}><WithWords>{(words) => (
          <Stats
            progress={progress}
            items={allItems}
            words={words}
            practise={practise}
            reset={() => setProgress((before) => ({ ...emptyProgress, mine: before.mine }))}
          />
        )}</WithWords></Suspense>}

        {view === "konto" && <Konto />}
        {view === "uppgifter" && <Solving />}
        {view === "tiden" && <Timing />}
        {view === "plugga" && <Studying />}
        {view === "provguide" && <Guide />}
        {view === "sa-funkar" && <How />}
        {view === "integritet" && <Privacy />}
        {view === "villkor" && <Terms />}
        {view === "om" && (
          <section className="page about">
            <h1>Om Axiom</h1>
            <p className="lead">Axiom är en fri övningssida för högskoleprovet. Du övar på hela den verbala delen: svåra ord, läsförståelse på svenska och engelska, och MEK, där man fyller luckor i korta texter. Den kvantitativa delen är på väg, med en exempeluppgift per delprov så länge. Sidan har {BANK.length} MEK-uppgifter, 75 texter att läsa och {total.toLocaleString("sv-SE")} ord{CAN_CREATE && ", och kan skapa fler uppgifter"}.</p>
            <p>Ett axiom är något man utgår från utan att behöva bevisa det. Vårt är att utbildning inte ska vara en klassfråga. Därför är allt här gratis.</p>
            <h2>Texterna är nyskrivna</h2>
            <p>Alla MEK-uppgifter och alla texter med frågor är skrivna av AI i provets stil. Inga meningar kommer från tidningsartiklar eller gamla högskoleprov, eftersom de texterna kan vara skyddade av upphovsrätt. Exempelmeningarna, de flesta synonymerna och {(total - fromExams).toLocaleString("sv-SE")} av orden är också skrivna av AI. En del synonymer bygger på Folkets synonymlexikon Synlex, © Viggo Kann, KTH 2009, i bearbetad form (<a href="synlex.txt">licens</a>). Typsnitten och programdelarna som andra har gjort står i <a href="licenser.txt">listan över licenser</a>.</p>
            <h2>{fromExams.toLocaleString("sv-SE")} ord har kommit på riktiga prov</h2>
            <p>De är märkta med vilket prov de kom på. Orden från 2006 och framåt har oftast kvar provets egna svarsalternativ. De äldre orden, från 54 prov mellan 1977 och 2005, har nya förklaringar och svarsalternativ skrivna av AI. Orden och provens alternativ kommer från tidigare högskoleprov (UHR, <a href="https://www.studera.nu/hogskoleprov/om/forbereda/tidigare/">studera.nu</a>), delvis via SweSAT Synonyms av Yvonne Adesam och Lars Borin, Språkbanken Text, Göteborgs universitet, <a href="https://creativecommons.org/licenses/by/4.0/deed.sv">CC BY 4.0</a>. Urvalet är bearbetat.</p>
            {CAN_CREATE && (
              <>
                <h2>Så kontrolleras nya uppgifter</h2>
                <p>Varje uppgift som skapas på sidan löses av ett separat AI-anrop som inte får se facit. Om svaret blir ett annat, eller om fler än ett förslag går att försvara, kastas uppgiften.</p>
              </>
            )}
            <h2>Det här vet vi inte</h2>
            <p>Uppgifterna är inte utprövade på provdeltagare. Nivåerna lätt, medel och svår är en bedömning, så de kan vara lättare eller svårare än de riktiga. Ser något ut att vara fel kan det alltså vara det.</p>
            <h2>Så funkar det</h2>
            <p>Hur orden väljs och hur repetitionen och poängen fungerar står under <a href="#sa-funkar">Så funkar Axiom</a>.</p>
            {SYNC ? (
              <>
                <h2>Dina uppgifter</h2>
                <p>Det du övar sparas i din webbläsare och på en server inom EU, så att du kan fortsätta där du var. Vi har ingen reklam, säljer inga uppgifter och behöver inte veta vem du är. I <a href="#integritet">integritetspolicyn</a> står allt som sparas, varför och hur länge. Du kan radera allt under <a href="#konto">Konto</a>. Här finns också <a href="#villkor">användarvillkoren</a>.</p>
              </>
            ) : (
              <>
                <h2>Dina svar stannar hos dig</h2>
                <p>Resultaten sparas bara i din webbläsare. Safari kan ta bort dem om du inte öppnar sidan på en vecka. Under <a href="#framsteg">Statistik</a> kan du spara en kopia.{CAN_CREATE && " När du skapar uppgifter skickas ämnet du skriver till en AI-tjänst."}</p>
              </>
            )}
            {SYNC && CAN_CREATE && <p>När du skapar uppgifter skickas ämnet du skriver till en AI-tjänst.</p>}
            <p>När du tävlar mot en kompis finns frågorna, resultaten och namnet du skrev i själva länken. Inget skickas till oss, men den som får länken kan se det.</p>
            <h2>Kontakt</h2>
            <p>Axiom är gjord av Adrian Larsson, som också ansvarar för dina uppgifter. Frågor, fel eller tips? Skriv till <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>
            <p>Axiom är ett fristående projekt utan koppling till UHR. Riktiga prov finns på <a href="https://www.studera.nu/hogskoleprov/om/forbereda/tidigare/">studera.nu</a>.</p>
          </section>
        )}
        {SYNC && PRACTISING.includes(view) && <Remark />}
      </Broken></main>
      <Fresh />
      <footer className="foot">
        <div>
          <nav aria-label="Sidfot">
            <a href="#verbal">Verbala delen</a>
            <a href="#kvant">Kvantitativa delen</a>
            <a href="#mek">Öva MEK</a>
            <a href="#ord">Öva ord</a>
            <a href="#lasa">Öva läsning</a>
            <a href="#helprov">Helt provpass</a>
            <a href="#tavla">Tävla mot en kompis</a>
            <a href="#uppgifter">Tips</a>
            <a href="fragor.html">Vanliga frågor</a>
            <a href="#sa-funkar">Så funkar Axiom</a>
            <a href="#om">Om Axiom</a>
            {SYNC && <a href="#integritet">Integritetspolicy</a>}
            {SYNC && <a href="#villkor">Användarvillkor</a>}
            <a href={`mailto:${CONTACT}`}>Kontakt</a>
            <a href="https://www.studera.nu/hogskoleprov/">Högskoleprovet på studera.nu</a>
          </nav>
        </div>
      </footer>
    </>
  );
}

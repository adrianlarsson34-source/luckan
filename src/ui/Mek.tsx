import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { ADAPTED } from "../core/adapt.ts";
import { EXAM_PATTERN, EXAM_SECONDS, likeExam, optionOrders } from "../core/exam.ts";
import { shuffle } from "../core/random.ts";
import type { MekItem } from "../core/types.ts";
import { wentBack } from "./back.ts";
import { countAnswers } from "./days.ts";
import { Leave } from "./Leave.tsx";
import { adapt, BANK, pickRound, ranked, SHOWN_EXAMS } from "./mekQuestions.ts";
import { toTop } from "./motion.ts";
import { useTime } from "./Pace.tsx";
import { isComplete, isSession, newSession, score, secondsLeft, secondsUsed, type Session } from "./session.ts";
import { COUNT, Setup } from "./Setup.tsx";
import { Sheet } from "./Sheet.tsx";
import { bestScore, isFilter, load, recordAnswer, useProgress, useStored, type Filter, type Progress } from "./store.ts";
import { repeatWordsFrom } from "./words.tsx";

const EXAM_KEY = "luckan.exam";
/** Leads to a round with questions that were missed. */
export const AGAIN = "#omgang/missade";
/** Questions in a round of missed ones. */
const ROUND = 10;

const useFilter = () => useStored<Filter>("luckan.filter", { gaps: 0, level: 0 }, isFilter);
export const useMekExam = () => useStored<Session | null>(EXAM_KEY, null, isSession);

/** The way back to a test while there is time left. */
export function unfinishedExam(exam: Session | null) {
  if (!exam || exam.finishedAt || secondsLeft(exam, Date.now()) <= 0) return null;
  return { href: "#prov", text: exam.exam ? `Fortsätt MEK-pass ${exam.exam}` : "Fortsätt ditt MEK-pass" };
}

/** The way back to a round that was left half done. */
export function unfinished(practice: Session | null) {
  const answered = practice?.picks.filter((pick) => pick !== null).length ?? 0;
  return practice && answered && answered < practice.items.length ? { href: "#omgang", text: `Fortsätt din omgång, ${answered} av ${practice.items.length} klara` } : null;
}

/** The round of practice, which is kept while the visitor is on other pages.. */
export function usePractice({ progress, missed, shown, onAnswer }: {
  progress: Progress;
  /** Questions that were wrong the last time. */
  missed: MekItem[];
  shown: boolean;
  onAnswer(item: MekItem, right: boolean): void;
}) {
  const [filter] = useFilter();
  const [practice, setPractice] = useStored<Session | null>("luckan.practice", null, isSession);
  const renew = () => {
    const session = newSession({ mode: "practice", title: "Övning", items: pickRound(progress, filter) });
    setPractice(filter.level === ADAPTED && !filter.missed ? { ...session, adapted: true } : session);
  };
  useEffect(() => {
    if (!practice) renew();
  }, [practice, filter, progress]);

  // Whoever comes back wants new questions, not the round that was finished last time.
  useLayoutEffect(() => {
    if (shown && practice && isComplete(practice) && !wentBack()) renew();
  }, [shown]);

  /** Opens a round with some of these questions. */
  const practise = (items: MekItem[]) => {
    setPractice(newSession({ mode: "practice", title: "Övning", items: shuffle(items).slice(0, ROUND) }));
    location.hash = "omgang";
  };
  useLayoutEffect(() => {
    if (location.hash !== AGAIN) return;
    history.replaceState(history.state, "", "#omgang");
    if (missed.length) practise(missed);
    // Only on the way in. A question that is answered right now leaves the list, but stays in the round.
  }, [shown]);

  const pick = (i: number, option: number) => {
    if (!practice || practice.picks[i] !== null) return;
    const item = practice.items[i]!;
    const picks = practice.picks.with(i, option);
    // Only the ones after this can be changed. The visitor has already seen the others.
    const later = practice.adapted && picks.slice(i + 1).every((pick) => pick === null) ? practice.items.length - i - 1 : 0;
    const next = later ? adapt(progress, filter, practice.items.slice(0, i + 1), picks, later) : [];
    setPractice(next.length && next.length === later
      ? { ...practice, picks, items: [...practice.items.slice(0, i + 1), ...next], orders: [...practice.orders.slice(0, i + 1), ...optionOrders(next)] }
      : { ...practice, picks });
    onAnswer(item, option === item.answer);
  };

  return { practice, setPractice, pick, renew, practise };
}

/** The choices before a round of practice. */
export function PracticeSetup({ progress, missed, practice, renew }: { progress: Progress; missed: number; practice: Session | null; renew(): void }) {
  const [filter, setFilter] = useFilter();
  const found = useMemo(() => ranked(progress, filter).length, [progress, filter]);
  const left = unfinished(practice);
  const start = () => {
    renew();
    location.hash = "omgang";
  };
  return (
    <section className="page">
      <h1>Öva i lugn och ro</h1>
      <p className="lead">Svar och förklaring direkt efter varje uppgift.</p>
      {left && <div className="go"><a className="main sun" href={left.href}>{left.text}</a></div>}
      <Setup filter={filter} set={setFilter} found={found} missed={missed} start={start} />
    </section>
  );
}

export function Practice({ session, set, pick, renew, level }: { session: Session; set(session: Session): void; pick(i: number, option: number): void; renew(): void; level: string | null }) {
  return (
    <section className="page at-work">
      <Leave to="#trana" />
      <div className="heading bare">
        <h1>Öva i lugn och ro</h1>
        {level && <a className="streak" href="#framsteg">Din nivå <b>ca {level}</b></a>}
      </div>
      <Sheet
        session={session}
        go={(current) => set({ ...session, current })}
        pick={pick}
        finish={() => {}}
        again={() => { renew(); toTop(); }}
        againLabel="Ny omgång"
      />
    </section>
  );
}

/** Tests on time: the ready ones, and those the visitor puts together. */
export function Tests({ progress, missed }: { progress: Progress; missed: number }) {
  const [, setProgress] = useProgress();
  const [filter, setFilter] = useFilter();
  const [exam, setExam] = useMekExam();
  /** A test that is handed in is kept, so that the visitor can come back to the answers, but it does not open by itself. */
  const [look, setLook] = useState(false);
  const { times } = useTime();
  const found = useMemo(() => ranked(progress, filter).length, [progress, filter]);
  const best = (test: MekItem[]) => bestScore(progress, test);
  const open = exam && (!exam.finishedAt || look);

  const start = (test: { exam?: number; items: MekItem[]; seconds: number }) => {
    setExam(newSession({ mode: "exam", title: "Svarsformulär", ...test }));
    setLook(true);
    toTop();
  };
  /** A test with the questions and the time the visitor has chosen. */
  const startOwn = () => {
    const adapted = filter.level === ADAPTED && !filter.missed;
    const all = adapted ? adapt(progress, filter, [], [], BANK.length) : ranked(progress, filter);
    const count = filter.count ?? COUNT;
    const items = filter.gaps ? all.slice(0, count) : likeExam(all, count);
    start({ items, seconds: Math.round((items.length * EXAM_SECONDS * (filter.pace === 0 ? 0 : times)) / EXAM_PATTERN.length) });
  };

  const finishExam = useCallback(() => {
    const running = load<Session | null>(EXAM_KEY, null, isSession);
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

  return (
    <section className={open ? "page at-work" : "page"}>
      {open ? (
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
          <Setup timed filter={filter} set={setFilter} found={found} missed={missed} start={startOwn} />
          <h2 className="ready">Färdiga pass</h2>
          <p>Tio uppgifter på åtta minuter, med lika många luckor per uppgift som i provet hösten 2024. De sex första är nyast. De är skrivna efter en jämförelse med riktiga uppgifter och är tänkta att vara svårare än de andra.</p>
          <ul className="tests">
            {SHOWN_EXAMS.map(({ items, i }) => (
              <li key={i}>
                <button type="button" onClick={() => start({ exam: i + 1, items, seconds: Math.round(EXAM_SECONDS * times) })}>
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
  );
}

import { abilityOf, ADAPTED, suited } from "../core/adapt.ts";
import { buildExams, gapCount, LIKE_EXAM, likeExam } from "../core/exam.ts";
import { shuffle } from "../core/random.ts";
import type { MekItem } from "../core/types.ts";
import rawBank from "../data/bank.json";
import type { Session } from "./session.ts";
import { COUNT } from "./Setup.tsx";
import type { Filter, Progress } from "./store.ts";

/** All our own MEK questions. */
export const BANK = rawBank as MekItem[];
export const EXAMS = buildExams(BANK);
const LIKEST = new Set(BANK.slice(LIKE_EXAM).map(({ id }) => id));
/** The tests in the order they are shown, with those most like the exam first. The numbers never change. */
export const SHOWN_EXAMS = EXAMS.map((items, i) => ({ items, i })).sort((a, b) => Number(LIKEST.has(b.items[0]!.id)) - Number(LIKEST.has(a.items[0]!.id)) || a.i - b.i);

/** The questions that fit what the visitor has chosen: unseen ones first, with those most like the exam before the others, then missed ones, then the rest. */
export function ranked(progress: Progress, { gaps, level, missed }: Filter): MekItem[] {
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

/** With fewer new questions than this, old ones may suit better. */
const FRESH = 40;

/** The questions for the ones left in a round, after how the round has gone. New questions go before old ones. */
export function adapt(progress: Progress, filter: Filter, done: Session["items"], picks: Session["picks"], count: number): MekItem[] {
  const answered = done.flatMap((item, i) => (picks[i] === null ? [] : [{ item, right: picks[i] === item.answer }]));
  const used = new Set(answered.map(({ item }) => item.id));
  const free = ranked(progress, filter).filter(({ id }) => !used.has(id));
  const fresh = free.filter(({ id }) => !progress.answers[id]);
  const ability = abilityOf(earlier(progress).filter(({ item }) => !used.has(item.id)), answered);
  return likeExam(suited(fresh.length >= FRESH ? fresh : free, ability), count, done.length);
}

/** The questions for a new round of practice. */
export function pickRound(progress: Progress, filter: Filter): MekItem[] {
  if (filter.level === ADAPTED && !filter.missed) return adapt(progress, filter, [], [], filter.count ?? COUNT);
  const all = ranked(progress, filter);
  // Someone may have answered all the missed ones right since then.
  const picked = (all.length ? all : ranked(progress, { ...filter, missed: false })).slice(0, filter.count ?? COUNT);
  // The very first round starts with the easiest questions.
  return Object.keys(progress.answers).length ? picked : picked.sort((a, b) => a.level - b.level || gapCount(a) - gapCount(b));
}

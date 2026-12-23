import { createEmptyCard, fsrs, Rating, State, type Grade } from "ts-fsrs";
import { shuffle, type Random } from "./random.ts";
import { examYear, type Card } from "./words.ts";

/**
 * Spaced repetition with FSRS, an open model of forgetting. It estimates how firmly each word is
 * remembered and shows it again when the chance of remembering has dropped to 90 percent.
 */
const RETENTION = 0.9;
/** The most days a word can be put off. */
const LONGEST = 365;
const scheduler = fsrs({ request_retention: RETENTION, maximum_interval: LONGEST, enable_fuzz: false });
/** Every word is seen once more during this many days before the exam. */
export const LAST_LAP = 14;

export { Rating, type Grade };

/** What is stored per word. Times are in milliseconds. */
export interface Memory {
  due: number;
  last_review: number;
  /** Days until the chance of remembering has dropped to 90 percent. */
  stability: number;
  difficulty: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: State;
  /** When the word was seen for the first time. */
  added: number;
  /** When it was last missed, until it has been remembered again after a real pause. */
  missed?: number;
}
export type Deck = Record<string, Memory>;

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
export const MEMORY_DAY = DAY;
const SOON = 20 * MINUTE;
/** On a scale from 1 to 10. */
const HARD = 6;
/** How hard the scheduler finds a new word that is missed at once. */
const MISSED_NEW = scheduler.init_difficulty(Rating.Again);
/** How long a word waits after a miss, once it has been answered right. */
const PAUSE = 60 * MINUTE;
/** The least time since a miss for a right answer to say anything about memory. */
const FRESH = 30 * MINUTE;
/** Answers closer together than this belong to the same sitting, also when midnight falls between them. */
const SITTING = 6 * 60 * MINUTE;
export const NEW_PER_DAY = 10;
/** A word is learned when it is expected to last this many days. */
export const LEARNED_DAYS = 21;

/** The scheduler counts days in UTC. Local time is passed as if it were UTC, so that a new day starts at midnight here. */
const offset = (time: number) => new Date(time).getTimezoneOffset() * MINUTE;
const toLocal = (time: number) => new Date(time - offset(time));
const fromLocal = (date: Date) => date.getTime() + offset(date.getTime());

/**
 * Without an exam a word can be put off for months. With one, a word that would come back after
 * the exam is seen during the last two weeks instead. The words are spread out over those days.
 */
export function beforeExam(due: number, word: string, now: number, exam: number | null): number {
  if (!exam || due < exam || exam <= now) return due;
  const spread = [...word].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 9973, 7) % (LAST_LAP - 1);
  const day = startOfDay(exam) - (1 + spread) * DAY + 12 * 60 * MINUTE;
  // Seen again too early it does little good, so a word from the last days is left as it is.
  return day - now >= DAY ? day : due;
}

/** Plans the whole deck anew after a change of exam. */
export const replan = (deck: Deck, now: number, exam: number | null): Deck =>
  Object.fromEntries(
    Object.entries(deck).map(([word, memory]) =>
      memory.scheduled_days >= 1
        ? [word, { ...memory, due: beforeExam(memory.last_review + memory.scheduled_days * DAY, word, now, exam) }]
        : [word, memory],
    ),
  );

export function review(deck: Deck, word: string, grade: Grade, now: number, exam: number | null = null): Deck {
  const before = deck[word];
  // Right after a miss the answer has just been read, so knowing it proves nothing. Such an answer leaves the memory
  // as it was, and the word comes back in an hour. Remembered then, it comes back tomorrow, and after that as usual.
  const missedToday = grade !== Rating.Again && before?.missed !== undefined && sameDay(before.missed, now);
  if (missedToday && now - before.missed! < FRESH) {
    return { ...deck, [word]: { ...before, due: now + PAUSE, last_review: now, scheduled_days: 0, reps: before.reps + 1 } };
  }
  const rested = before && !sameDay(before.last_review, now);
  // A word that is remembered after a night, or with an effort twice the same day, needs no more turns today.
  const past = before && grade !== Rating.Again && (rested || (grade === Rating.Hard && before.missed === undefined));
  const current = before
    ? {
        ...before,
        due: toLocal(before.due),
        // The scheduler counts midnights. A few minutes across midnight are not a day.
        last_review: toLocal(rested ? before.last_review : now),
        elapsed_days: 0,
        ...(past && { state: State.Review, learning_steps: 0 }),
      }
    : createEmptyCard(toLocal(now));
  const { card } = scheduler.next(current, toLocal(now), grade);
  // On its first day a word is new, and missing it a few times is part of learning it. However many times it is
  // missed, it counts as no harder than after one miss. Otherwise it would come back every few days for weeks.
  const firstDay = before && sameDay(before.added, now);
  return {
    ...deck,
    [word]: {
      due: missedToday ? now + DAY : beforeExam(fromLocal(card.due), word, now, exam),
      last_review: now,
      stability: card.stability,
      difficulty: firstDay ? Math.min(card.difficulty, Math.max(before.difficulty, MISSED_NEW)) : card.difficulty,
      scheduled_days: missedToday ? 1 : Math.min(LONGEST, card.scheduled_days),
      learning_steps: missedToday ? 0 : card.learning_steps,
      reps: card.reps,
      lapses: card.lapses,
      state: missedToday ? State.Review : card.state,
      added: before?.added ?? now,
      ...(grade === Rating.Again && { missed: now }),
    },
  };
}

/**
 * Puts a word from a missed MEK question among the repetitions. One that is already there comes back
 * today, but keeps its history, since the question may have been missed for another reason.
 */
export const bringBack = (deck: Deck, word: string, now: number): Deck =>
  deck[word] ? { ...deck, [word]: { ...deck[word], due: Math.min(deck[word].due, now) } } : review(deck, word, Rating.Again, now);

/** Asking the clock for midnight is slow, and with thousands of words it is asked for the same day each time. */
let midnight = 0;
/** No day is shorter than this, not even when the clocks change. */
const SHORTEST_DAY = 23 * 60 * MINUTE;
const startOfDay = (time: number) => (time >= midnight && time - midnight < SHORTEST_DAY ? midnight : new Date(time).setHours(0, 0, 0, 0));
/** Whether two answers belong to the same day of practice. Also true if the clock has been set back. */
const sameDay = (earlier: number, now: number) => now - earlier < SITTING || startOfDay(earlier) === startOfDay(now);
const startOfToday = (now: number) => (midnight = startOfDay(now));
const daysUntil = (due: number, now: number) => Math.max(0, Math.round((startOfDay(due) - startOfDay(now)) / DAY));

/** Adds a word whose meaning has just been shown. Reading is not remembering, so it starts like a word that was missed. */
export const addSeen = (deck: Deck, word: string, now: number): Deck => (deck[word] ? deck : review(deck, word, Rating.Again, now));

/**
 * Whether a word should be asked now. A word put off by days is ready from the morning of its day,
 * so nobody has to wait for the hour they happened to practise last time.
 */
export const comesBackSoon = (memory: Memory, now: number) =>
  memory.scheduled_days >= 1 ? memory.last_review < startOfToday(now) && now - memory.last_review >= SITTING && (memory.due <= now || startOfDay(memory.due) <= now) : memory.due - now <= SOON;

/** How long it is until the word comes back, such as "om 2 dagar". */
export function waits(memory: Memory, now: number): string {
  if (comesBackSoon(memory, now)) return "nu";
  if (memory.due - now <= PAUSE) return "om ungefär en timme";
  const days = daysUntil(memory.due, now);
  if (days <= 1) return days ? "i morgon" : "senare i dag";
  if (days < 14) return `om ${days} dagar`;
  return days < 60 ? `om ${Math.round(days / 7)} veckor` : `om ${Math.round(days / 30)} månader`;
}

/** When the word comes back, as the end of a sentence. */
export function comesBack(memory: Memory, now: number): string {
  if (comesBackSoon(memory, now)) return "om en stund";
  if (memory.due - now <= PAUSE) return "om ungefär en timme";
  const days = daysUntil(memory.due, now);
  if (days <= 1) return days ? "i morgon" : "senare i dag";
  if (days < 7) return `på ${new Date(memory.due).toLocaleDateString("sv-SE", { weekday: "long" })}`;
  return `den ${new Date(memory.due).toLocaleDateString("sv-SE", { day: "numeric", month: "long", ...(days > 300 && { year: "numeric" }) })}`;
}

export const dueWords = (deck: Deck, now: number) =>
  Object.keys(deck).filter((word) => comesBackSoon(deck[word]!, now)).sort((a, b) => deck[a]!.due - deck[b]!.due);

/** The latest count, since the same deck is counted several times for each card that is shown. */
let counted: { deck: Deck; day: number; words: number } | null = null;
export function newToday(deck: Deck, now: number): number {
  const day = startOfToday(now);
  if (counted?.deck !== deck || counted.day !== day) {
    let words = 0;
    for (const word in deck) if (deck[word]!.added >= day) words++;
    counted = { deck, day, words };
  }
  return counted.words;
}

export const daysTo = (day: number, now: number) => daysUntil(day, now);

/** New words a day that it takes to see them all before the last lap, however many that is. Null without an exam that far ahead. */
export function paceForAll(unseen: number, now: number, exam: number | null): number | null {
  const days = exam && exam > now ? daysUntil(exam, now) - LAST_LAP : 0;
  return days > 0 ? Math.ceil(unseen / days) : null;
}

/**
 * Minutes a day at a steady pace, with the repetitions. A simulation of the time up to an exam gave about nine cards
 * a day for each new word, and we count on six seconds a card. Nobody has been timed.
 */
export const minutesFor = (pace: number) => Math.max(5, 5 * Math.round((pace * 9 * 6) / 60 / 5));

/**
 * New words a day, so that all have been seen before the last lap. Ten is a sensible pace.
 * More than 25 would give too many repetitions later on.
 */
export function newPerDay(unseen: number, now: number, exam: number | null): number {
  return Math.min(25, Math.max(NEW_PER_DAY, paceForAll(unseen, now, exam) ?? 0));
}

/** Low numbers first. */
const turn = (card: Card) => -examYear(card) || (card.likely ? 1 : 2);

/** Every word in the order it is taught: words from the latest exams first, then the likely ones. */
export const inOrder = <T extends Card>(cards: readonly T[]) => cards.toSorted((a, b) => turn(a) - turn(b));

/** Words to go through now: everything that is due, then new words up to the limit. Words from real exams come first, the latest exams before older ones, then the likely words. */
export function session(cards: readonly Card[], deck: Deck, now: number, newLimit: number, random: Random = Math.random): string[] {
  const known = new Set(cards.map(({ word }) => word));
  const fresh = shuffle(cards.filter(({ word }) => !deck[word]), random)
    .sort((a, b) => turn(a) - turn(b))
    .slice(0, Math.max(0, newLimit));
  return [...dueWords(deck, now).filter((word) => known.has(word)), ...fresh.map(({ word }) => word)];
}

/** Words that have been practised today and are finished for the day. */
export const finishedToday = (deck: Deck, now: number) =>
  Object.keys(deck).filter((word) => deck[word]!.last_review >= startOfToday(now) && !comesBackSoon(deck[word]!, now));

/** new: never seen. learning: still asked several times a day. known: put off by days. learned: put off by weeks. */
export type Status = "new" | "learning" | "known" | "learned";
export const statusOf = (memory: Memory | undefined): Status =>
  !memory ? "new" : memory.state !== State.Review ? "learning" : memory.stability >= LEARNED_DAYS ? "learned" : "known";

/** How firmly a word is remembered, from 0 for a new word to 1 for a learned one. */
export function strength(memory: Memory | undefined): number {
  const status = statusOf(memory);
  if (status === "new") return 0;
  if (status === "learning") return 0.15;
  return Math.min(1, 0.25 + (0.75 * Math.log(1 + memory!.stability)) / Math.log(1 + LEARNED_DAYS));
}

export function countStatuses(words: readonly Card[], deck: Deck): Record<Status, number> {
  const count = { new: 0, learning: 0, known: 0, learned: 0 };
  for (const { word } of words) count[statusOf(deck[word])]++;
  return count;
}

/** The deck without the words that have been taken out of practice. The same deck if there are none. */
export function withoutRetired(deck: Deck, retired: ReadonlySet<string>): Deck {
  const kept = Object.entries(deck).filter(([word]) => !retired.has(word));
  return kept.length === Object.keys(deck).length ? deck : Object.fromEntries(kept);
}

/** How many words are due on each of the coming days. The first number is today, with anything overdue. */
export function forecast(deck: Deck, now: number, days = 7): number[] {
  const counts = Array.from({ length: days }, () => 0);
  for (const { due } of Object.values(deck)) {
    const day = daysUntil(due, now);
    if (day < days) counts[day]!++;
  }
  return counts;
}

/** How many of the practised words are likely to be remembered at a time, if nothing is repeated until then. */
export function remembered(deck: Deck, at: number): number {
  const sum = Object.values(deck).reduce((total, { missed, stability, last_review }) => {
    if (missed !== undefined) return total;
    return total + scheduler.forgetting_curve(Math.max(0, (at - last_review) / DAY), stability);
  }, 0);
  return Math.round(sum);
}

/** The words that have been hardest, among those that have been missed. */
export const hardest = (deck: Deck, count: number) =>
  Object.keys(deck)
    .filter((word) => deck[word]!.lapses > 0 || deck[word]!.missed !== undefined || deck[word]!.difficulty > HARD)
    .sort((a, b) => deck[b]!.lapses - deck[a]!.lapses || deck[b]!.difficulty - deck[a]!.difficulty)
    .slice(0, count);

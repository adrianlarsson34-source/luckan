import { createEmptyCard, fsrs, Rating, State, type Grade } from "ts-fsrs";
import { shuffle, type Random } from "./random.ts";
import type { Card } from "./words.ts";

/**
 * Spaced repetition with FSRS, an open model of forgetting. It estimates how firmly each word is
 * remembered and shows it again when the chance of remembering has dropped to 90 percent.
 */
const RETENTION = 0.9;
const scheduler = fsrs({ request_retention: RETENTION, maximum_interval: 365, enable_fuzz: false });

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
}
export type Deck = Record<string, Memory>;

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
const SOON = 20 * MINUTE;
export const NEW_PER_DAY = 10;
/** A word is learned when it is expected to last this many days. */
export const LEARNED_DAYS = 21;

/** The scheduler counts days in UTC. Local time is passed as if it were UTC, so that a new day starts at midnight here. */
const offset = (time: number) => new Date(time).getTimezoneOffset() * MINUTE;
const toLocal = (time: number) => new Date(time - offset(time));
const fromLocal = (date: Date) => date.getTime() + offset(date.getTime());

export function review(deck: Deck, word: string, grade: Grade, now: number): Deck {
  const before = deck[word];
  const current = before
    ? { ...before, due: toLocal(before.due), last_review: toLocal(before.last_review), elapsed_days: 0 }
    : createEmptyCard(toLocal(now));
  const { card } = scheduler.next(current, toLocal(now), grade);
  return {
    ...deck,
    [word]: {
      due: fromLocal(card.due),
      last_review: now,
      stability: card.stability,
      difficulty: card.difficulty,
      scheduled_days: card.scheduled_days,
      learning_steps: card.learning_steps,
      reps: card.reps,
      lapses: card.lapses,
      state: card.state,
      added: before?.added ?? now,
    },
  };
}

const startOfDay = (now: number) => new Date(now).setHours(0, 0, 0, 0);
const daysUntil = (due: number, now: number) => Math.max(0, Math.round((startOfDay(due) - startOfDay(now)) / DAY));

/**
 * Whether a word should be asked now. A word put off by days is ready from the morning of its day,
 * so nobody has to wait for the hour they happened to practise last time.
 */
export const comesBackSoon = (memory: Memory, now: number) =>
  memory.scheduled_days >= 1 ? startOfDay(memory.due) <= now && memory.last_review < startOfDay(now) : memory.due - now <= SOON;

/** When the word comes back, as the end of a sentence. */
export function comesBack(memory: Memory, now: number): string {
  if (comesBackSoon(memory, now)) return "om en stund";
  const days = daysUntil(memory.due, now);
  if (days <= 1) return days ? "i morgon" : "senare i dag";
  if (days < 7) return `på ${new Date(memory.due).toLocaleDateString("sv-SE", { weekday: "long" })}`;
  return `den ${new Date(memory.due).toLocaleDateString("sv-SE", { day: "numeric", month: "long", ...(days > 300 && { year: "numeric" }) })}`;
}

export const dueWords = (deck: Deck, now: number) =>
  Object.keys(deck).filter((word) => comesBackSoon(deck[word]!, now)).sort((a, b) => deck[a]!.due - deck[b]!.due);

export const newToday = (deck: Deck, now: number) =>
  Object.values(deck).filter(({ added }) => added >= startOfDay(now)).length;

/** Words to go through now: everything that is due, then new words up to the limit. */
export function session(cards: readonly Card[], deck: Deck, now: number, newLimit: number, random: Random = Math.random): string[] {
  const known = new Set(cards.map(({ word }) => word));
  const fresh = shuffle(cards.filter(({ word }) => !deck[word]), random).slice(0, Math.max(0, newLimit));
  return [...dueWords(deck, now).filter((word) => known.has(word)), ...fresh.map(({ word }) => word)];
}

/** Words that have been practised today and are finished for the day. */
export const finishedToday = (deck: Deck, now: number) =>
  Object.keys(deck).filter((word) => deck[word]!.last_review >= startOfDay(now) && !comesBackSoon(deck[word]!, now));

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

/** How many words are due on each of the coming days. The first number is today, with anything overdue. */
export function forecast(deck: Deck, now: number, days = 7): number[] {
  const counts = Array.from({ length: days }, () => 0);
  for (const { due } of Object.values(deck)) {
    const day = daysUntil(due, now);
    if (day < days) counts[day]!++;
  }
  return counts;
}

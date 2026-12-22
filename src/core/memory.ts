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

export function review(deck: Deck, word: string, grade: Grade, now: number): Deck {
  const before = deck[word];
  const { card } = scheduler.next(before ? { ...before, elapsed_days: 0 } : createEmptyCard(new Date(now)), new Date(now), grade);
  return {
    ...deck,
    [word]: {
      due: card.due.getTime(),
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

/** Whether a word should come back in the same sitting. */
export const comesBackSoon = (memory: Memory, now: number) => memory.due - now <= SOON;

export function waitText(memory: Memory, now: number): string {
  const wait = memory.due - now;
  if (wait < DAY / 2) return `${Math.max(1, Math.round(wait / MINUTE))} min`;
  const days = Math.max(1, Math.round(wait / DAY));
  if (days < 60) return days === 1 ? "1 dag" : `${days} dagar`;
  return `${Math.round(days / 30)} mån`;
}

const startOfDay = (now: number) => new Date(now).setHours(0, 0, 0, 0);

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

export type Status = "new" | "learning" | "learned";
export const statusOf = (memory: Memory | undefined): Status =>
  !memory ? "new" : memory.state === State.Review && memory.stability >= LEARNED_DAYS ? "learned" : "learning";

export const learnedCount = (deck: Deck) => Object.values(deck).filter((memory) => statusOf(memory) === "learned").length;

/** How many words are due on each of the coming days. The first number is today, with anything overdue. */
export function forecast(deck: Deck, now: number, days = 7): number[] {
  const counts = Array.from({ length: days }, () => 0);
  for (const { due } of Object.values(deck)) {
    const day = Math.max(0, Math.round((startOfDay(due) - startOfDay(now)) / DAY));
    if (day < days) counts[day]!++;
  }
  return counts;
}

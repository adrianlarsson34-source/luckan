import { shuffle, type Random } from "./random.ts";
import type { MekItem } from "./types.ts";

export interface Card {
  word: string;
  meaning: string;
  /** What else the word can mean. The meaning above is the one to remember first. */
  also?: string[];
  /** Other words for it, apart from those in the meaning. They give the answer away in a test. */
  synonyms?: string[];
  /** A sentence with the word between asterisks. */
  example?: string;
  /** The latest exam that asked for the word, such as "hösten 2024". */
  exam?: string;
  /** Chosen because it resembles the words of recent exams. Asked after the exam words, before the rest. */
  likely?: boolean;
}

/** A word with four wrong meanings, so that it can be asked as in the word test of the exam. */
export interface Word extends Card {
  wrong: string[];
  /** Taken out of practice. Kept in the file, since links to old challenges may ask for it. */
  retired?: boolean;
}

/** The year of the latest exam that asked for the word. 0 if none did. */
export const examYear = ({ exam }: Card) => (exam ? Number(exam.slice(-4)) : 0);

export const WORD_LETTERS = ["A", "B", "C", "D", "E"] as const;

/** Words explained in some MEK questions, each word once. */
export function glossaryOf(items: readonly MekItem[]): Card[] {
  const cards = new Map<string, Card>();
  for (const { glossary } of items) {
    for (const { word, meaning } of glossary) if (!cards.has(word)) cards.set(word, { word, meaning });
  }
  return [...cards.values()];
}

export type WordResults = Record<string, { first: boolean; last: boolean }>;

/** Remembers how it went this time, and still how it went the first time. */
export const withResult = (results: WordResults, name: string, right: boolean): WordResults => ({ ...results, [name]: { first: results[name]?.first ?? right, last: right } });

/** Unseen words first, then the ones that went wrong, then the rest. */
export function pickWords(words: readonly Word[], results: WordResults, count: number, random: Random = Math.random): Word[] {
  const rank = ({ word }: Word) => (!results[word] ? 0 : results[word].last ? 2 : 1);
  return shuffle(words, random).sort((a, b) => rank(a) - rank(b)).slice(0, count);
}

export interface WordRound {
  words: string[];
  /** Meanings in the order they are shown. */
  options: string[][];
  picks: (string | null)[];
}

/** The right answer is spread evenly over the five letters. */
export function newWordRound(words: readonly Word[], random: Random = Math.random): WordRound {
  const slots = shuffle(words.map((_, i) => i % 5), random);
  return {
    words: words.map(({ word }) => word),
    options: words.map(({ meaning, wrong }, i) => shuffle(wrong, random).toSpliced(slots[i]!, 0, meaning)),
    picks: words.map(() => null),
  };
}

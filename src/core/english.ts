import raw from "../data/english.json";
import { shuffle, type Random } from "./random.ts";
import type { WordResults } from "./words.ts";

/** An English word with its Swedish meaning in the example sentence, where it stands between asterisks. */
export interface EnglishWord {
  /** Verb, noun, adjective, or one of the small words that tie a text together. */
  kind: "v" | "n" | "a" | "f";
  word: string;
  meaning: string;
  example: string;
}

export const ENGLISH = raw.words as EnglishWord[];
/** Words whose meanings could answer each other's sentences, so they never meet in one question. */
export const APART = raw.apart as [string, string][];

const apart = new Set(APART.flatMap(([a, b]) => [`${a}|${b}`, `${b}|${a}`]));
export const canMeet = (a: EnglishWord, b: EnglishWord) => a.kind === b.kind && a.word !== b.word && !apart.has(`${a.word}|${b.word}`);

export interface EnglishQuestion {
  word: EnglishWord;
  options: string[];
}

/** At most this many of the words in a round are ones that were missed before. */
const MISSED_PER_ROUND = 4;

/** Some words that went wrong last time, then new ones, then the rest. */
export function englishRound(results: WordResults, count = 10, random: Random = Math.random): EnglishQuestion[] {
  const all = shuffle(ENGLISH, random);
  const missed = all.filter(({ word }) => results[word]?.last === false);
  const picked = [...missed.slice(0, MISSED_PER_ROUND), ...all.filter(({ word }) => !results[word]), ...missed.slice(MISSED_PER_ROUND), ...all.filter(({ word }) => results[word]?.last)].slice(0, count);
  return shuffle(picked, random).map((word) => ({
    word,
    options: shuffle([word, ...shuffle(ENGLISH.filter((other) => canMeet(word, other)), random).slice(0, 3)], random).map(({ meaning }) => meaning),
  }));
}

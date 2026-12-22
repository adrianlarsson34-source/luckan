import { VERBAL } from "./scale.ts";

/** Scaled scores to aim for, every tenth. */
export const LOWEST = 0.5;
export const HIGHEST = 2;
export const STEP = 50;
/** Saved instead of a number when the visitor wants every word, so that the goal grows with the list. */
export const EVERY_WORD = 1_000_000;
/** How steeply the share of the words rises towards the top. Our own judgement. */
const CURVE = 2.5;

export const isLevel = (level: number) => level >= LOWEST && level <= HIGHEST;

/** Correct answers, of 80, that the score took on the latest exam. */
export const neededFor = (level: number) => VERBAL.from[Math.round(level * 10)]!;

/**
 * Words to learn for a score. There is no data that ties the two together. The top score leaves room
 * for only a few wrong answers, so it takes every word. Below it the share falls quickly, since each
 * tenth lower allows more mistakes, and the words from real exams come first in any case.
 */
export function wordsFor(level: number, available: number) {
  if (level >= HIGHEST) return available;
  return Math.min(available, Math.round((available * (level / HIGHEST) ** CURVE) / STEP) * STEP);
}

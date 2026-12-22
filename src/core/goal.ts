import { VERBAL } from "./scale.ts";

/** Scaled scores to choose between. */
export const LEVELS = [1.0, 1.2, 1.5, 1.8, 2.0] as const;
/** The list keeps growing, but nobody needs all of it. The advice is a share of this many words. */
const PLENTY = 1500;
export const STEP = 50;

/** The share of right answers that the score takes on the whole verbal part. */
export const shareFor = (level: number) => VERBAL.from[Math.round(level * 10)]! / VERBAL.questions;

/**
 * Words to learn for a score. There is no data that ties the two together, so this simply takes
 * the same share of the words as the score takes of the questions.
 */
export const wordsFor = (level: number, available: number) =>
  Math.min(available, Math.round((shareFor(level) * PLENTY) / STEP) * STEP);

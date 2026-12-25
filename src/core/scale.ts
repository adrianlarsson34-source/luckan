/**
 * The official conversion table for the verbal part on 18 October 2026: the lowest number of
 * correct answers, out of 80, for each step from 0.0 to 2.0.
 * https://www.studera.nu/globalassets/05-hogskoleprovet/normeringstabeller/normering-ht2026-18-oktober/norm26b_verb.pdf
 */
export const VERBAL = {
  name: "hösten 2026",
  questions: 80,
  mean: 0.83,
  from: [0, 21, 23, 25, 28, 31, 34, 38, 41, 45, 49, 52, 56, 59, 61, 64, 67, 69, 71, 73, 75],
} as const;

/** The same for the quantitative part, as in provpass.json. */
export const QUANTITATIVE = { name: "hösten 2026", questions: 80, from: [0, 16, 18, 20, 22, 25, 28, 32, 36, 40, 44, 48, 52, 56, 60, 64, 67, 70, 72, 74, 76] } as const;
type Norm = Pick<typeof VERBAL | typeof QUANTITATIVE, "name" | "questions" | "from">;

/** The verbal part has four subtests with this many questions each. */
export const PART_QUESTIONS = 20;

/** Scaled score for a number of correct answers on the whole verbal or quantitative part. */
export const scaled = (correct: number, { from }: Norm = VERBAL) => from.findLastIndex((lowest) => correct >= lowest) / 10;

const fromShare = (share: number, norm: Norm) => scaled(Math.round(share * norm.questions), norm);

export interface Estimate {
  score: number;
  low: number;
  high: number;
}

/**
 * What the same share of correct answers would give on the whole part. There is no
 * official table for a single subtest. The range is an 80 percent Wilson interval,
 * so it only covers chance, not that our questions may be easier or harder than the real ones.
 */
export function estimate(right: number, total: number, norm: Norm = VERBAL): Estimate {
  const z = 1.2816;
  const share = right / total;
  const middle = share + (z * z) / (2 * total);
  const spread = z * Math.sqrt((share * (1 - share)) / total + (z * z) / (4 * total * total));
  const size = 1 + (z * z) / total;
  return { score: fromShare(share, norm), low: fromShare((middle - spread) / size, norm), high: fromShare((middle + spread) / size, norm) };
}

/** The same for several subtests together. They count equally, however many answers each has. */
export function estimateTogether(parts: readonly { right: number; total: number }[]): Estimate {
  const total = parts.reduce((sum, part) => sum + part.total, 0);
  const share = parts.reduce((sum, part) => sum + part.right / part.total, 0) / parts.length;
  return estimate(share * total, total);
}

export const decimal = (score: number) => score.toFixed(1).replace(".", ",");

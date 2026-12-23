import { seeded, shuffle, type Random } from "./random.ts";
import type { GapCount, MekItem } from "./types.ts";

/** Gaps per question, as in the verbal section of the exam in autumn 2024 (questions 21–30). */
export const EXAM_PATTERN: readonly GapCount[] = [1, 2, 3, 1, 2, 1, 2, 3, 1, 2];
export const EXAM_SECONDS = 8 * 60;
export const FIRST_QUESTION = 21;
/** Questions and tests in the first edition of the bank. Newer ones fill tests of their own, so that a test someone has done keeps its questions. */
const FIRST_ITEMS = 279;
export const FIRST_TESTS = 27;

export const gapCount = (item: MekItem) => item.options[0]?.words.length ?? 0;

/** Splits the bank into as many full tests as it can fill, without using a question twice. */
export function buildExams(bank: readonly MekItem[], seed = 2027): MekItem[][] {
  return [...fillExams(bank.slice(0, FIRST_ITEMS), seed), ...fillExams(bank.slice(FIRST_ITEMS), seed)];
}

function fillExams(bank: readonly MekItem[], seed: number): MekItem[][] {
  const random = seeded(seed);
  const piles = new Map<number, MekItem[]>();
  for (const gaps of [1, 2, 3]) {
    piles.set(gaps, shuffle(bank.filter((item) => gapCount(item) === gaps), random));
  }
  const exams: MekItem[][] = [];
  for (;;) {
    const exam: MekItem[] = [];
    for (const gaps of EXAM_PATTERN) {
      const item = piles.get(gaps)?.pop();
      if (!item) return exams;
      exam.push(item);
    }
    exams.push(exam);
  }
}

/** Order to show the options in. The answer letters are spread evenly over the questions. */
export function optionOrders(items: readonly MekItem[], random: Random = Math.random): number[][] {
  const letters = shuffle([0, 1, 2, 3], random);
  const slots = shuffle(items.map((_, i) => letters[i % 4]!), random);
  return items.map((item, i) => {
    const order = shuffle(
      item.options.map((_, index) => index).filter((index) => index !== item.answer),
      random,
    );
    order.splice(slots[i]!, 0, item.answer);
    return order;
  });
}

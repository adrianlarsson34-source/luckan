import { seeded, shuffle, type Random } from "./random.ts";
import type { GapCount, MekItem } from "./types.ts";

/** Gaps per question, as in the verbal section of the exam in autumn 2024 (questions 21–30). */
export const EXAM_PATTERN: readonly GapCount[] = [1, 2, 3, 1, 2, 1, 2, 3, 1, 2];
export const EXAM_SECONDS = 8 * 60;
export const FIRST_QUESTION = 21;
/** Where each new batch in the bank begins. Every batch fills tests of its own, so that a test someone has done keeps its questions. */
const BATCHES = [0, 279, 339, 399];
/** From here on the questions are written after a comparison with 300 real ones from 2020 to 2026: harder words and options that are closer to each other. */
export const LIKE_EXAM = 399;
/** Tests in the first batch. */
export const FIRST_TESTS = 27;

export const gapCount = (item: MekItem) => item.options[0]?.words.length ?? 0;

/** Takes questions in order of preference, with the gaps the exam has as long as there are any. `from` is how many the test already has. */
export function likeExam(ranked: readonly MekItem[], count: number, from = 0): MekItem[] {
  const left = [...ranked];
  return Array.from({ length: Math.min(count, left.length) }, (_, i) => {
    const at = left.findIndex((item) => gapCount(item) === EXAM_PATTERN[(from + i) % EXAM_PATTERN.length]);
    return left.splice(Math.max(0, at), 1)[0]!;
  });
}

/** Splits the bank into as many full tests as it can fill, without using a question twice. */
export function buildExams(bank: readonly MekItem[], seed = 2027): MekItem[][] {
  return BATCHES.flatMap((from, i) => fillExams(bank.slice(from, BATCHES[i + 1]), seed));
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

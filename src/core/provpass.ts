/** One part of a real exam. The booklet stays at studera.nu, and only the key is ours to keep. */
export interface Pass {
  /** The number of the part on the day of the exam. */
  n: number;
  kind: "verbal" | "kvant";
  /** The right letter for each question. */
  key: string;
  file: string;
}
export interface OldExam {
  day: string;
  passes: Pass[];
  /** The official score tables: the lowest number of right answers out of 80 for each step from 0.0 to 2.0. */
  verbal: number[];
  kvant: number[];
}

const FILES = "https://www.studera.nu/globalassets/05-hogskoleprovet/";
export const booklet = ({ file }: Pass) => FILES + file;

interface Part { name: string; from: number; to: number; options: 4 | 5 }
/** The English texts may only be shown for a week, so the booklets of the verbal part end after question 30. The English questions are ours. */
export const PARTS: Record<Pass["kind"], readonly Part[]> = {
  verbal: [{ name: "ORD", from: 1, to: 10, options: 5 }, { name: "LÄS", from: 11, to: 20, options: 4 }, { name: "MEK", from: 21, to: 30, options: 4 }, { name: "ELF", from: 31, to: 40, options: 4 }],
  kvant: [{ name: "XYZ", from: 1, to: 12, options: 4 }, { name: "KVA", from: 13, to: 22, options: 4 }, { name: "NOG", from: 23, to: 28, options: 5 }, { name: "DTK", from: 29, to: 40, options: 4 }],
};
/** The time for a part of the exam. */
export const MINUTES = 55;
export const NAMES = { verbal: "Verbal", kvant: "Kvantitativ" } as const;

/** Whoever has the adapted exam gets 80 minutes instead of 55. https://www.studera.nu/hogskoleprov/anmalan/anpassning/dyslexi/ */
export const EXTENDED = 80 / 55;

export const NONE = "-";
export const count = (kind: Pass["kind"]) => PARTS[kind].at(-1)!.to;
/** The subtests that were part of a test. Verbal tests from before the English questions were added have 30 answers. */
export const partsOf = ({ kind }: Pass, picks: string) => PARTS[kind].filter(({ to }) => to <= picks.length);
export const rightIn = ({ key }: Pass, picks: string, from = 1, to = picks.length) =>
  [...picks].filter((pick, i) => i + 1 >= from && i < to && key[i] === pick).length;

/** How each subtest went, and how it usually goes in the other parts that have been done. */
export function byPart(pass: Pass, picks: string, others: readonly { pass: Pass; picks: string }[]) {
  return partsOf(pass, picks).map(({ name, from, to }) => {
    const numbers = Array.from({ length: to - from + 1 }, (_, i) => from + i);
    const right = rightIn(pass, picks, from, to);
    const before = others.filter((other) => other.pass.kind === pass.kind && other.picks.length >= to);
    return {
      name, right, asked: numbers.length, share: right / numbers.length,
      wrong: numbers.filter((n) => picks[n - 1] !== NONE && picks[n - 1] !== pass.key[n - 1]),
      empty: numbers.filter((n) => picks[n - 1] === NONE),
      usual: before.length ? before.reduce((sum, other) => sum + rightIn(other.pass, other.picks, from, to), 0) / before.length : null,
    };
  });
}

const QUESTIONS = 80;
/** The score for a number of right answers. Only exact when all 80 questions have been answered. */
export function normed(table: readonly number[], right: number, asked: number): number {
  const all = Math.round((right / asked) * QUESTIONS);
  return table.findLastIndex((lowest) => all >= lowest) / 10;
}

const MONTHS = ["januari", "februari", "mars", "april", "maj", "juni", "juli", "augusti", "september", "oktober", "november", "december"];
export function dayText(day: string) {
  const [year, month, date] = day.split("-").map(Number) as [number, number, number];
  return { term: `${month < 7 ? "Våren" : "Hösten"} ${year}`, date: `${date} ${MONTHS[month - 1]}` };
}

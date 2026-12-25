import { FIRST_TESTS } from "./exam.ts";
import { FIXED, QUANT, type QuantId, type QuantItem, type Source } from "./quant.ts";
import { seeded, shuffle, type Random } from "./random.ts";
import type { MekItem } from "./types.ts";
import { examYear, type Word } from "./words.ts";

interface ReadingQuestion {
  /** Empty for a gap in a cloze text. */
  question: string;
  options: string[];
  answer: number;
  why: string;
  /** Why each option is wrong, empty for the right one. */
  wrong: string[];
  /** Our own estimate: 1 easy, 2 medium, 3 hard. */
  level: 1 | 2 | 3;
  /** Set when the question was replaced, so that an answer to the old one is not counted for it. */
  rev?: number;
  /** The place in the text that decides the answer, word for word. */
  quote: string;
}

/** A text to read, in Swedish (LÄS) or English (ELF). Paragraphs are separated by an empty line. */
export interface ReadingText {
  id: string;
  part: "LÄS" | "ELF";
  /** A cloze text has numbered gaps, written [1] to [5]. */
  kind: "short" | "long" | "cloze";
  title: string;
  topic: string;
  text: string;
  questions: ReadingQuestion[];
}

/** Questions per subtest in one verbal test. */
export const PER_PART = 10;
/** The four verbal subtests in the order of the exam, with the time UHR recommends for each. */
export const PARTS = [
  { id: "ord", name: "Ord", minutes: 3, count: PER_PART },
  { id: "las", name: "Läs", minutes: 22, count: PER_PART },
  { id: "mek", name: "MEK", minutes: 8, count: PER_PART },
  { id: "elf", name: "ELF", minutes: 22, count: PER_PART },
] as const;
export type PartId = (typeof PARTS)[number]["id"];
/** All eight, the verbal ones first. */
export const ALL_PARTS = [...PARTS, ...QUANT] as const;
export const partOf = ({ part }: Pick<Task, "part">) => ALL_PARTS.find(({ id }) => id === part)!;
export const PASS_SECONDS = 55 * 60;

/** One question of any kind. */
export interface Task {
  id: string;
  part: PartId | QuantId;
  options: string[];
  answer: number;
  word?: Word;
  mek?: MekItem;
  reading?: { text: ReadingText; number: number };
  quant?: { item: QuantItem; source?: Source | undefined };
}

export const wordTask = (word: Word): Task => ({ id: `ord:${word.word}`, part: "ord", options: [word.meaning, ...word.wrong], answer: 0, word });
export const mekTask = (mek: MekItem): Task => ({ id: `mek:${mek.id}`, part: "mek", options: mek.options.map(({ words }) => words.join(" – ")), answer: mek.answer, mek });
export const readingTasks = (text: ReadingText): Task[] =>
  text.questions.map(({ options, answer, rev }, i) => ({ id: `${text.id}-${i + 1}${rev ? `.${rev}` : ""}`, part: text.part === "LÄS" ? "las" : "elf", options, answer, reading: { text, number: i + 1 } }));

export function quantTasks({ sources, tasks }: { sources: Source[]; tasks: QuantItem[] }): Task[] {
  const byId = new Map(sources.map((source) => [source.id, source]));
  return tasks.map((item) => ({ id: item.id, part: item.part, options: item.options ?? FIXED[item.part]!, answer: item.answer, quant: { item, source: byId.get(item.source ?? "") } }));
}
/** What a question is read together with. Questions about the same text or diagram share it. */
export const sheetOf = ({ reading, quant }: Task) => reading?.text ?? quant?.source;

/** Texts to practise together: the short English ones have a single question each, so they come in a group. */
export interface Unit {
  id: string;
  part: Task["part"];
  title: string;
  topic: string;
  tasks: Task[];
}

/** The sentence a gap stands in, cut into what comes before and after the gap. */
export function aroundGap(text: string, gap: number): [string, string] {
  const sentences = text.split("\n\n").flatMap((paragraph) => paragraph.split(/(?<=[.!?][’”]?)\s+(?=[\p{Lu}‘“[])/u));
  const [before = "", after = ""] = (sentences.find((sentence) => sentence.includes(`[${gap}]`)) ?? "").split(`[${gap}]`);
  return [before, after];
}

export function buildUnits(texts: readonly ReadingText[]): Unit[] {
  const units: Unit[] = [];
  const grouped = new Map<string, Unit>();
  for (const text of texts) {
    const tasks = readingTasks(text);
    const part = tasks[0]!.part;
    if (text.part === "LÄS" || text.kind !== "short") {
      units.push({ id: text.id, part, title: text.title, topic: text.kind === "cloze" ? `${text.topic}, lucktext` : text.topic, tasks });
      continue;
    }
    const set = text.id.slice(0, -1);
    const group = grouped.get(set);
    if (group) group.tasks.push(...tasks);
    else {
      const made: Unit = { id: `${set}-korta`, part, title: "", topic: "Korta texter", tasks };
      grouped.set(set, made);
      units.push(made);
    }
  }
  [...grouped.values()].forEach((unit, i) => (unit.title = `Fem korta texter, del ${i + 1}`));
  return units;
}

/**
 * Whole verbal tests: ten questions from each subtest, in the order of the exam.
 * Only words that have been in real exams are used.
 */
export function buildPasses(words: readonly Word[], mekTests: readonly MekItem[][], texts: readonly ReadingText[], seed = 2027): Task[][] {
  /** Texts written for the same test share the first part of the id. Those that start with ex are extra practice. */
  const sets = (part: ReadingText["part"]) => {
    const all = new Map<string, Task[]>();
    for (const text of texts.filter((other) => other.part === part && !other.id.startsWith("ex"))) {
      const set = text.id.slice(0, -1);
      all.set(set, [...(all.get(set) ?? []), ...readingTasks(text)]);
    }
    return [...all.values()];
  };
  const las = sets("LÄS");
  const elf = sets("ELF");
  // Words from older exams have wrong options of our own, not those of the exam.
  const ord = shuffle(words.filter((word) => examYear(word) >= 2006), seeded(seed));
  // Taken from the end, since visitors start with the first MEK tests. Newer tests are left out, or old whole tests would change.
  const mek = mekTests.slice(0, FIRST_TESTS).toReversed();
  const count = Math.min(las.length, elf.length, mek.length, Math.floor(ord.length / PER_PART));
  return Array.from({ length: count }, (_, i) => [
    ...ord.slice(i * PER_PART, (i + 1) * PER_PART).map(wordTask),
    ...las[i]!,
    ...mek[i]!.map(mekTask),
    ...elf[i]!,
  ]);
}

/** Order to show the options in, with the right letters spread evenly within each subtest. */
export function taskOrders(tasks: readonly Task[], random: Random = Math.random): number[][] {
  const slots = new Map<string, number>();
  for (const { id } of PARTS) {
    const own = tasks.filter(({ part }) => part === id);
    const letters = shuffle(own[0]?.options.map((_, i) => i) ?? [], random);
    const spread = shuffle(own.map((_, i) => letters[i % letters.length]!), random);
    own.forEach((task, i) => slots.set(task.id, spread[i]!));
  }
  // In the quantitative part the options go from the least to the largest, or are always the same.
  return tasks.map(({ id, options, answer, quant }) => quant ? options.map((_, i) => i) :
    shuffle(options.map((_, i) => i).filter((i) => i !== answer), random).toSpliced(slots.get(id)!, 0, answer));
}

import { shuffle, type Random } from "./random.ts";

/** One shape in a drawing: a path, a circle or a text. The class says what it stands for. */
export type Shape = { d: string; c?: string } | { o: [x: number, y: number, r: number]; c?: string } | { t: string; x: number; y: number; a?: "middle" | "end" | "start"; c?: string };
export interface Drawing { kind: "draw"; size: [width: number, height: number]; label: string; shapes: Shape[] }
export interface Chart {
  /** Standing bars, lying bars, lines or a population pyramid. */
  kind: "bars" | "rows" | "lines" | "pyramid";
  label: string;
  labels: string[];
  series: { name: string; values: number[] }[];
  /** The distance between the lines, and where the scale ends. */
  step: number;
  top: number;
  /** A finer distance, with no number beside the lines. */
  minor?: number;
  unit?: string;
  /** Write out only every so many labels. */
  every?: number;
  /** What the labels stand for. */
  axis?: string;
}
export interface Pies { kind: "pies"; label: string; labels: string[]; pies: { name: string; values: number[] }[] }
export interface Table { kind: "table"; head: string[]; rows: string[][]; caption?: string; /** Whether the last row is a sum. */ total?: boolean }
export type Figure = Drawing | Chart | Pies | Table;

/** What the questions in DTK are about: one page of diagrams, tables or a map. */
export interface Source { id: string; title: string; note: string; figures: Figure[]; credit?: string }

export type QuantId = "xyz" | "kva" | "nog" | "dtk";
/** A task in the quantitative part. Text between dollar signs is maths, see math.ts. */
export interface QuantItem {
  id: string;
  part: QuantId;
  /** The whole test it belongs to, from 1. */
  set: number;
  /** Our own estimate: 1 easy, 2 medium, 3 hard. */
  level: 1 | 2 | 3;
  topic: string;
  answer: number;
  /** What is given, before the question. */
  text?: string;
  ask?: string;
  /** The two quantities in KVA, or the two statements in NOG. */
  one?: string;
  two?: string;
  /** Missing in KVA and NOG, where they are always the same. */
  options?: string[];
  figure?: Drawing;
  source?: string;
  /** The solution, step by step. */
  why: string[];
  /** A quicker way, or something to look out for. */
  tip?: string;
  /** What went wrong for someone who chose an option, by its number. */
  wrong?: Record<string, string>;
}

/** The four quantitative subtests in the order of the exam, with the number of tasks and the time UHR recommends. */
export const QUANT = [
  { id: "xyz", name: "XYZ", minutes: 12, count: 12 },
  { id: "kva", name: "KVA", minutes: 10, count: 10 },
  { id: "nog", name: "NOG", minutes: 10, count: 6 },
  { id: "dtk", name: "DTK", minutes: 23, count: 12 },
] as const;
/** Whole tests of our own. A test checks that the file has as many. */
export const QUANT_SETS = 5;

export const FIXED: Partial<Record<QuantId, string[]>> = {
  kva: ["I är större än II", "II är större än I", "I är lika med II", "informationen är otillräcklig"],
  nog: ["i (1) men ej i (2)", "i (2) men ej i (1)", "i (1) tillsammans med (2)", "i (1) och (2) var för sig", "ej genom de båda påståendena"],
};

/**
 * Tasks for a round: new ones first, then those that went wrong, then the rest, and the easy ones before the hard.
 * Questions to the same source come together. The later tests are used first, so that the first whole tests stay new longer.
 */
export function pickQuant(items: readonly QuantItem[], results: Record<string, { last: boolean }>, count: number, random: Random = Math.random): QuantItem[] {
  const groups = [...new Set(items.map(({ id, source }) => source ?? id))].map((name) => items.filter(({ id, source }) => (source ?? id) === name));
  const turn = (group: QuantItem[]) => (group.some(({ id }) => !results[id]) ? 0 : group.some(({ id }) => !results[id]!.last) ? 1 : 2);
  const picked: QuantItem[][] = [];
  let size = 0;
  for (const group of shuffle(groups, random).sort((a, b) => turn(a) - turn(b) || (turn(a) === 0 ? b[0]!.set - a[0]!.set : 0))) {
    if (size >= count) break;
    picked.push(group);
    size += group.length;
  }
  const level = (group: QuantItem[]) => group.reduce((sum, item) => sum + item.level, 0) / group.length;
  return picked.sort((a, b) => level(a) - level(b)).flat();
}

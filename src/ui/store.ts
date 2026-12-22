import { useEffect, useState } from "react";
import type { MekItem } from "../core/types.ts";
import type { WordResults } from "../core/words.ts";

export const MEMORY_KEY = "luckan.memory";
export const WORD_RESULTS_KEY = "luckan.ordresults";
/** Fewer answers than this say too little to be turned into a score. */
export const ENOUGH = 10;

export interface Tries {
  right: number;
  total: number;
}

export interface Progress {
  /** Latest result and totals per question. */
  answers: Record<string, { right: number; wrong: number; last: boolean; first?: boolean }>;
  exams: { exam: number; score: number; seconds: number; at: number }[];
  /** Questions the visitor has generated. */
  mine: MekItem[];
}

export const emptyProgress: Progress = { answers: {}, exams: [], mine: [] };

export function load<T>(key: string, fallback: T | (() => T)): T {
  const start = () => (fallback instanceof Function ? fallback() : fallback);
  try {
    const saved = localStorage.getItem(key);
    return saved ? (JSON.parse(saved) as T) : start();
  } catch {
    return start();
  }
}

/** State that survives a reload. Works as ordinary state where storage is blocked. */
export function useStored<T>(key: string, fallback: T | (() => T)) {
  const [value, setValue] = useState(() => load(key, fallback));
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Private mode or a full disk: keep going without saving.
    }
  }, [key, value]);
  return [value, setValue] as const;
}

export function recordAnswer(progress: Progress, id: string, right: boolean): Progress {
  const before = progress.answers[id] ?? { right: 0, wrong: 0, last: false, first: right };
  const after = { ...before, right: before.right + (right ? 1 : 0), wrong: before.wrong + (right ? 0 : 1), last: right };
  return { ...progress, answers: { ...progress.answers, [id]: after } };
}

/** Results the first time each question was seen. Repeats would make the visitor look better than they are. */
export function firstTries(progress: Progress): Tries {
  const answers = Object.values(progress.answers);
  return { right: answers.filter(({ first, wrong }) => first ?? wrong === 0).length, total: answers.length };
}

export function firstWordTries(results: WordResults): Tries {
  const all = Object.values(results);
  return { right: all.filter(({ first }) => first).length, total: all.length };
}

import { useEffect, useState } from "react";
import type { MekItem } from "../core/types.ts";

export interface Progress {
  /** Latest result and totals per question. */
  answers: Record<string, { right: number; wrong: number; last: boolean; first?: boolean }>;
  exams: { exam: number; score: number; seconds: number; at: number }[];
  /** Questions the visitor has generated. */
  mine: MekItem[];
}

export const emptyProgress: Progress = { answers: {}, exams: [], mine: [] };

function load<T>(key: string, fallback: T): T {
  try {
    const saved = localStorage.getItem(key);
    return saved ? (JSON.parse(saved) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** State that survives a reload. Works as ordinary state where storage is blocked. */
export function useStored<T>(key: string, fallback: T) {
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
export function firstTries(progress: Progress) {
  const answers = Object.values(progress.answers);
  return { right: answers.filter(({ first, wrong }) => first ?? wrong === 0).length, total: answers.length };
}

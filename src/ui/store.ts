import { useCallback, useSyncExternalStore } from "react";
import type { Deck } from "../core/memory.ts";
import type { MekItem } from "../core/types.ts";
import type { WordResults } from "../core/words.ts";

export const MEMORY_KEY = "luckan.memory";
export const WORD_RESULTS_KEY = "luckan.ordresults";
export const WORD_ROUND_KEY = "luckan.ordround";
/** Whether a saved deck can be used. */
export const isDeck = (deck: Deck) => Object.values(deck).every((memory) => typeof memory?.due === "number" && typeof memory.stability === "number");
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

/** What was last read or written per key. `raw` is undefined for a value that could not be saved. */
const cache = new Map<string, { raw: string | null | undefined; value: unknown }>();
const listeners = new Set<() => void>();
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const kind = (value: unknown) => (Array.isArray(value) ? "array" : value === null ? "null" : typeof value);

/** The saved value if it still has the expected form. Missing or odd fields get their value from the fallback. */
function repair<T>(saved: unknown, fallback: T): T {
  if (fallback === null) return saved as T;
  if (kind(saved) !== kind(fallback)) return fallback;
  if (!isObject(fallback) || !isObject(saved)) return saved as T;
  const odd = Object.entries(fallback).filter(([name, value]) => kind(saved[name]) !== kind(value));
  return odd.length ? ({ ...saved, ...Object.fromEntries(odd) } as T) : (saved as T);
}

/** Reads a saved value. `valid` can turn down one that would break the page. */
export function load<T>(key: string, fallback: T | (() => T), valid: (value: T) => boolean = () => true): T {
  const kept = cache.get(key);
  let raw: string | null | undefined;
  try {
    raw = localStorage.getItem(key);
  } catch {
    raw = undefined;
  }
  if (kept && (kept.raw === undefined || kept.raw === raw)) return kept.value as T;
  const start = fallback instanceof Function ? fallback() : fallback;
  let value = start;
  try {
    const saved = raw ? repair(JSON.parse(raw) as unknown, start) : start;
    if (saved === start || saved === null || valid(saved)) value = saved;
  } catch {
    // Not readable: start over.
  }
  cache.set(key, { raw, value });
  return value;
}

/** Saves at once, so that nothing is lost if the page is closed the next moment. */
export function save(key: string, value: unknown) {
  let raw: string | undefined = JSON.stringify(value);
  try {
    localStorage.setItem(key, raw);
  } catch {
    // Private mode or a full disk: the value lasts for this visit.
    raw = undefined;
  }
  cache.set(key, { raw, value });
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    removeEventListener("storage", listener);
  };
}

export function forget(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Nothing is saved then.
  }
  cache.delete(key);
  listeners.forEach((listener) => listener());
}

/** State that survives a reload and is shared by all open tabs. */
export function useStored<T>(key: string, fallback: T | (() => T), valid?: (value: T) => boolean) {
  const read = () => load(key, fallback, valid);
  const value = useSyncExternalStore(subscribe, read);
  const set = useCallback(
    (next: T | ((before: T) => T)) => save(key, next instanceof Function ? next(load(key, fallback, valid)) : next),
    [key],
  );
  return [value, set] as const;
}

/** Everything the visitor has saved, as text to keep or move to another browser. */
export function backup(): string {
  const names = Object.keys(localStorage).filter((name) => name.startsWith("luckan."));
  return JSON.stringify(Object.fromEntries(names.map((name) => [name, localStorage.getItem(name)])));
}

/** Puts a backup back. Returns false, and changes nothing, if the text is not one. */
export function restore(text: string): boolean {
  let saved: unknown;
  try {
    saved = JSON.parse(text);
  } catch {
    return false;
  }
  if (!isObject(saved)) return false;
  const entries = Object.entries(saved).filter((entry): entry is [string, string] => entry[0].startsWith("luckan.") && typeof entry[1] === "string");
  if (!entries.length) return false;
  for (const [name, value] of entries) localStorage.setItem(name, value);
  cache.clear();
  listeners.forEach((listener) => listener());
  return true;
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

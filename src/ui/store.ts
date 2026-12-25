import { isOldResults, isOldRun, OLD_RESULTS_KEY, OLD_RUN_KEY } from "./oldRun.ts";
import { useCallback, useSyncExternalStore } from "react";
import { ADAPTED } from "../core/adapt.ts";
import type { DailyAnswer } from "../core/daily.ts";
import type { Days } from "../core/days.ts";
import { isHistory } from "../core/history.ts";
import type { Deck } from "../core/memory.ts";
import type { Declined } from "../core/offer.ts";
import { isSynced, merge } from "../core/sync.ts";
import type { MekItem } from "../core/types.ts";
import type { WordResults, WordRound } from "../core/words.ts";
import { isPlayed, isRun, PLAYED_KEY, RUN_KEY } from "./duels.ts";
import { isPassResults, isSavedRun, MISSED_KEY, PASS_KEY, PASS_RESULTS_KEY, QUANT_KEY, QUANT_PASS_KEY, QUANT_PASS_RESULTS_KEY, QUANT_RESULTS_KEY, READING_KEY, READING_RESULTS_KEY } from "./run.ts";
import { isItem, isSession } from "./session.ts";

const PROGRESS_KEY = "luckan.progress";
export const MEMORY_KEY = "luckan.memory";
export const DAYS_KEY = "luckan.dagar";
/** Seconds practised per day. */
export const TIME_KEY = "luckan.tid";
/** Word cards answered per day. */
export const CARDS_KEY = "luckan.kort";
/** How many answers were right, as it stood each day. */
export const HISTORY_KEY = "luckan.utveckling";
export const WORD_RESULTS_KEY = "luckan.ordresults";
export const ENGLISH_KEY = "luckan.engelska";
export const WORD_ROUND_KEY = "luckan.ordround";
/** Fewer answers than this say too little to be turned into a score. */
export const ENOUGH = 10;

export interface Tries {
  right: number;
  total: number;
}

export interface Progress {
  /** Latest result and totals per question. */
  answers: Record<string, { right: number; wrong: number; last: boolean; first?: boolean }>;
  exams: { exam: number; score: number; seconds: number; at: number; /** Ids of the questions. Missing in old results. */ items?: string[] }[];
  /** Questions the visitor has generated. */
  mine: MekItem[];
}

export const emptyProgress: Progress = { answers: {}, exams: [], mine: [] };

/** Which questions to practise. Zero means all, and level can also be ADAPTED. */
export interface Filter {
  gaps: number;
  level: number;
  /** Questions in a round. */
  count?: number;
  /** Only questions that were wrong the last time. */
  missed?: boolean;
  /** Zero for a test without a clock. Any other number means with one: 1, or 1.5 from an older choice. */
  pace?: number;
}

export const TARGETS_KEY = "luckan.dagsmal";
/** What the visitor wants to do: questions a day and hours a week. The words a day are kept with the plan for the words. */
export interface Targets { questions: number; hours: number }
/** Low enough to be done on a bad day too, since practising at all matters most. */
export const FIRST_TARGETS: Targets = { questions: 5, hours: 1 };
export const isTargets = (targets: Targets) => [targets?.questions, targets?.hours].every((value) => Number.isInteger(value) && value > 0);

/** What was last read or written per key. `raw` is undefined for a value that could not be saved. */
const cache = new Map<string, { raw: string | null | undefined; value: unknown }>();
const listeners = new Set<() => void>();
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const kind = (value: unknown) => (Array.isArray(value) ? "array" : value === null ? "null" : typeof value);

const areNumbers = (...values: unknown[]) => values.every((value) => typeof value === "number");
const areTexts = (value: unknown) => Array.isArray(value) && value.every((text) => typeof text === "string");
const eachValue = <T>(record: Record<string, T>, valid: (value: T) => boolean) => isObject(record) && Object.values(record).every(valid);

/** Whether a saved value can be used. These see whatever is in the browser or in a backup file, not only what the types promise. */
export const isDeck = (deck: Deck) =>
  eachValue(deck, (memory) => areNumbers(memory?.due, memory?.last_review, memory?.stability, memory?.difficulty, memory?.scheduled_days, memory?.learning_steps, memory?.reps, memory?.lapses, memory?.state, memory?.added) && (memory.missed === undefined || areNumbers(memory.missed)));
export const isWordResults = (results: WordResults) => eachValue(results, (result) => typeof result?.first === "boolean" && typeof result.last === "boolean");
export const isWordRound = ({ words, options, picks }: WordRound) =>
  areTexts(words) && [options, picks].every((list) => Array.isArray(list) && list.length === words.length) &&
  options.every(areTexts) && picks.every((pick) => pick === null || typeof pick === "string");
export const isDays = (days: Days) => eachValue(days, (count) => typeof count === "number");
export const isDaily = (answers: Record<string, DailyAnswer>) =>
  eachValue(answers, (answer) => typeof answer === "number" || (typeof answer?.id === "string" && typeof answer.option === "number"));
export const isFilter = ({ gaps, level, count, missed, pace }: Filter) =>
  [0, 1, 2, 3].includes(gaps) && [0, 1, 2, 3, ADAPTED].includes(level) && [undefined, 5, 10, 20, 30].includes(count) && [undefined, true, false].includes(missed) && [undefined, 0, 1, 1.5].includes(pace);
export const isProgress = ({ answers, exams, mine }: Progress) =>
  eachValue(answers, (answer) => areNumbers(answer?.right, answer?.wrong)) &&
  Array.isArray(exams) && exams.every((entry) => areNumbers(entry?.exam, entry?.score, entry?.seconds, entry?.at) && (entry.items === undefined || areTexts(entry.items))) &&
  Array.isArray(mine) && mine.every(isItem);

const SOUND_KEY = "luckan.sound";

/** The sign-up that the visitor put away, from when the start page told about it. Some still have it saved. */
export const SIGN_UP_KEY = "luckan.anmalan";
/** The Monday of the week when the last summary was opened. */
export const WEEK_KEY = "luckan.veckan";
/** What the visitor has answered to having an account. */
export const OFFER_KEY = "luckan.kontofraga";
export const isDeclined = (declined: Declined) => areNumbers(declined?.times, declined?.days);
export const isHidden = (mark: string) => typeof mark === "string";
/** The box about the home screen that the visitor has put away. */
export const HOME_KEY = "luckan.hemskarm";
/** Whether the two sentences that welcome a new visitor have been shown. */
export const INTRO_KEY = "luckan.valkommen";
/** What a backup may hold. A key that is missing here is not read back. */
export const KNOWN: Record<string, (value: never) => boolean> = {
  [PROGRESS_KEY]: isProgress,
  "luckan.filter": isFilter,
  "luckan.practice": isSession,
  "luckan.exam": isSession,
  "luckan.daily": isDaily,
  [DAYS_KEY]: isDays,
  [TIME_KEY]: isDays,
  [CARDS_KEY]: isDays,
  [HISTORY_KEY]: isHistory,
  "luckan.extra": ({ day, words }: { day: number; words: number }) => areNumbers(day, words),
  "luckan.part": (part: string) => typeof part === "string",
  "luckan.name": (name: string) => typeof name === "string",
  "luckan.dolj-klocka": (hidden: boolean) => typeof hidden === "boolean",
  "luckan.nya-per-dag": (pace: number) => typeof pace === "number",
  [TARGETS_KEY]: isTargets,
  "luckan.mal": ({ level, words }: { level: number; words: number }) => areNumbers(level, words),
  [HOME_KEY]: (hidden: boolean) => typeof hidden === "boolean",
  [INTRO_KEY]: (shown: boolean) => typeof shown === "boolean",
  [OLD_RUN_KEY]: isOldRun,
  [OLD_RESULTS_KEY]: isOldResults,
  "luckan.ord-stilla": (still: boolean) => typeof still === "boolean",
  "luckan.forlangd-tid": (extended: boolean) => typeof extended === "boolean",
  "luckan.tema": (theme: string) => theme === "dark" || theme === "light",
  [SIGN_UP_KEY]: isHidden,
  [WEEK_KEY]: isHidden,
  [OFFER_KEY]: isDeclined,
  "luckan.provdag": (day: string) => typeof day === "string",
  [RUN_KEY]: isRun,
  [PLAYED_KEY]: isPlayed,
  [MEMORY_KEY]: isDeck,
  [WORD_RESULTS_KEY]: isWordResults,
  [ENGLISH_KEY]: isWordResults,
  [WORD_ROUND_KEY]: isWordRound,
  [PASS_KEY]: isSavedRun,
  [PASS_RESULTS_KEY]: isPassResults,
  [QUANT_PASS_KEY]: isSavedRun,
  [QUANT_PASS_RESULTS_KEY]: isPassResults,
  [QUANT_KEY]: isSavedRun,
  [QUANT_RESULTS_KEY]: isWordResults,
  [READING_KEY]: isSavedRun,
  [MISSED_KEY]: isSavedRun,
  [READING_RESULTS_KEY]: isWordResults,
};

function fits(key: string, text: unknown): text is string {
  if (typeof text !== "string") return false;
  // The only value that is not saved as JSON.
  if (key === SOUND_KEY) return text === "on" || text === "off";
  try {
    return KNOWN[key]?.(JSON.parse(text) as never) ?? false;
  } catch {
    return false;
  }
}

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

export function subscribe(listener: () => void) {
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

/** The answers to MEK questions, and the tests. */
export const loadProgress = () => load(PROGRESS_KEY, emptyProgress, isProgress);
export const useProgress = () => useStored(PROGRESS_KEY, emptyProgress, isProgress);

/** Everything the visitor has saved, as text to keep or move to another browser. Also covers values that only last for this visit. */
export function backup(): string {
  const saved: Record<string, string> = {};
  for (const name of [...Object.keys(KNOWN), SOUND_KEY]) {
    const text = readText(name);
    if (text !== null) saved[name] = text;
  }
  return JSON.stringify(saved);
}

/**
 * Puts back what can be used in a backup, joined with what is already here, so that nothing practised in either place is lost.
 * Returns false, and changes nothing, if nothing in it can be used.
 */
export function restore(text: string): boolean {
  let saved: unknown;
  try {
    saved = JSON.parse(text);
  } catch {
    return false;
  }
  if (!isObject(saved)) return false;
  const entries = Object.entries(saved).filter((entry): entry is [string, string] => fits(...entry));
  if (!entries.length) return false;
  for (const [name, value] of entries) {
    const here = readText(name);
    if (fits(name, here)) {
      if (isSynced(name)) save(name, merge(name, JSON.parse(here), JSON.parse(value)));
    } else if (name !== SOUND_KEY) save(name, JSON.parse(value));
    else try { localStorage.setItem(name, value); } catch { /* Then the sound stays as it is. */ }
  }
  return true;
}

/** The saved text, or null if there is none that can be used. Also covers values that only last for this visit. */
export function readText(key: string): string | null {
  const kept = cache.get(key);
  let text: string | null = null;
  try {
    text = kept && kept.raw === undefined ? JSON.stringify(kept.value) : localStorage.getItem(key);
  } catch {
    // Storage is blocked and nothing has been saved yet.
  }
  return fits(key, text) ? text : null;
}

/** Saves a text that came from somewhere else. Returns false, and changes nothing, if this version of the page can't use it. */
export function writeText(key: string, text: string): boolean {
  if (!fits(key, text)) return false;
  save(key, JSON.parse(text));
  return true;
}

export function recordAnswer(progress: Progress, id: string, right: boolean): Progress {
  const before = progress.answers[id] ?? { right: 0, wrong: 0, last: false, first: right };
  const after = { ...before, right: before.right + (right ? 1 : 0), wrong: before.wrong + (right ? 0 : 1), last: right };
  return { ...progress, answers: { ...progress.answers, [id]: after } };
}

/** The best result on a test, or -1. A result counts only for the very same questions, since the tests change when the bank grows. */
export function bestScore({ exams }: Progress, test: MekItem[]): number {
  const ids = test.map(({ id }) => id).join();
  return Math.max(-1, ...exams.filter(({ items }) => items?.join() === ids).map(({ score }) => score));
}

/** Results the first time each question was seen, for all questions or some of them. Repeats would make the visitor look better than they are. */
export function firstTries(progress: Progress, among?: readonly { id: string }[]): Tries {
  const answers = among ? among.flatMap(({ id }) => progress.answers[id] ?? []) : Object.values(progress.answers);
  return { right: answers.filter(({ first, wrong }) => first ?? wrong === 0).length, total: answers.length };
}

export function firstWordTries(results: WordResults): Tries {
  const all = Object.values(results);
  return { right: all.filter(({ first }) => first).length, total: all.length };
}

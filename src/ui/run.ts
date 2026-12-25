import { PASS_SECONDS, taskOrders, type Task } from "../core/reading.ts";
import type { WordResults } from "../core/words.ts";
import type { Tries } from "./store.ts";

export const PASS_KEY = "luckan.helprov";
export const PASS_RESULTS_KEY = "luckan.helprov-resultat";
/** A round of missed questions from all parts. */
export const MISSED_KEY = "luckan.felomgang";
/** The same for the quantitative part. */
export const QUANT_PASS_KEY = "luckan.kvantpass";
export const QUANT_PASS_RESULTS_KEY = "luckan.kvantpass-resultat";
export const QUANT_KEY = "luckan.raknerunda";
export const QUANT_RESULTS_KEY = "luckan.kvant";
export const READING_KEY = "luckan.lasning";
export const READING_RESULTS_KEY = "luckan.lasresultat";

/** A whole test, or the questions to a text. Only ids are saved, the questions are looked up. */
export interface Run {
  /** The number of a whole test, or the id of a text. */
  name: number | string;
  ids: string[];
  orders: number[][];
  /** Chosen option index per question, or null. */
  picks: (number | null)[];
  current: number;
  startedAt: number;
  finishedAt?: number;
  /** The time, when the visitor has chosen another than the exam has. Zero means no clock. */
  seconds?: number;
}

export interface PassResult {
  pass: number;
  ids: string[];
  /** Correct answers in the order of the subtests. */
  right: number[];
  seconds: number;
  at: number;
}

export const newRun = (name: Run["name"], tasks: readonly Task[], now = Date.now(), seconds?: number): Run => ({
  name,
  ...(seconds !== undefined && { seconds }),
  ids: tasks.map(({ id }) => id),
  orders: taskOrders(tasks),
  picks: tasks.map(() => null),
  current: 0,
  startedAt: now,
});

/** The time a whole test may take. */
export const passLimit = ({ seconds = PASS_SECONDS }: Run) => seconds || Infinity;
const passSecondsLeft = (run: Run, now: number) => Math.max(0, passLimit(run) - Math.floor((now - run.startedAt) / 1000));
export const isRunning = (run: Run | null, now = Date.now()): run is Run => run !== null && run.finishedAt === undefined && passSecondsLeft(run, now) > 0;

const isIndex = (value: unknown, length: number) => Number.isInteger(value) && (value as number) >= 0 && (value as number) < length;

export const isSavedRun = (run: Run | null) => {
  if (run === null) return true;
  const { name, ids, orders, picks, current, startedAt, seconds } = run;
  return ["undefined", "number"].includes(typeof seconds) && ["string", "number"].includes(typeof name) && typeof startedAt === "number" &&
    [ids, orders, picks].every((list) => Array.isArray(list) && list.length === ids.length) &&
    ids.every((id) => typeof id === "string") && isIndex(current, ids.length) &&
    orders.every((order) => Array.isArray(order) && order.toSorted((a, b) => a - b).every((option, i) => option === i)) &&
    picks.every((pick, i) => pick === null || isIndex(pick, orders[i]!.length));
};

export const isPassResults = (results: PassResult[]) =>
  Array.isArray(results) && results.every((result) => [result?.pass, result?.seconds, result?.at].every((value) => typeof value === "number") &&
    Array.isArray(result.ids) && Array.isArray(result.right) && result.right.length === 4 && result.right.every((value) => typeof value === "number"));

export const sum = (numbers: readonly number[]) => numbers.reduce((all, number) => all + number, 0);

export const rightByPart = (parts: readonly { id: Task["part"] }[], tasks: Task[], run: Run) =>
  parts.map(({ id }) => tasks.filter((task, i) => task.part === id && run.picks[i] === task.answer).length);
export const secondsOf = (run: Run, end: number) => Math.min(passLimit(run), Math.round((end - run.startedAt) / 1000));

/** Results the first time each question to a text was seen. The ids of Swedish texts start with an l, English ones with an e. */
export function firstReadingTries(results: WordResults, part: "las" | "elf"): Tries {
  const own = Object.entries(results).filter(([id]) => id.startsWith(part[0]!));
  return { right: own.filter(([, { first }]) => first).length, total: own.length };
}

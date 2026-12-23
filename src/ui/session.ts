import { EXAM_SECONDS, optionOrders } from "../core/exam.ts";
import type { MekItem } from "../core/types.ts";

export interface Session {
  mode: "practice" | "exam";
  title: string;
  exam?: number;
  items: MekItem[];
  orders: number[][];
  /** Chosen option index per question, or null. */
  picks: (number | null)[];
  current: number;
  startedAt: number;
  /** The time for a test the visitor has put together. Zero means no clock. */
  seconds?: number;
  /** Questions left are changed after each answer, so that they suit the visitor. */
  adapted?: boolean;
  /** Set when a test has been handed in. */
  finishedAt?: number;
}

export function newSession(
  start: { mode: Session["mode"]; title: string; items: MekItem[]; exam?: number; seconds?: number; adapted?: boolean },
  now = Date.now(),
): Session {
  return {
    ...start,
    orders: optionOrders(start.items),
    picks: start.items.map(() => null),
    current: 0,
    startedAt: now,
  };
}

export const isRight = (session: Session, i: number) => session.picks[i] === session.items[i]!.answer;
export const score = (session: Session) => session.items.filter((_, i) => isRight(session, i)).length;

/** Practice shows the answer at once. A test shows it only after it is handed in. */
export const isRevealed = (session: Session, i: number) =>
  session.mode === "exam" ? session.finishedAt !== undefined : session.picks[i] !== null;

export const isComplete = (session: Session) =>
  session.mode === "exam" ? session.finishedAt !== undefined : session.picks.every((pick) => pick !== null);

/** The time a test may take. */
export const limit = ({ seconds = EXAM_SECONDS }: Session) => seconds || Infinity;

export const secondsLeft = (session: Session, now: number) =>
  Math.max(0, limit(session) - Math.floor((now - session.startedAt) / 1000));

export const secondsUsed = (session: Session) =>
  Math.min(limit(session), Math.round(((session.finishedAt ?? session.startedAt) - session.startedAt) / 1000));

export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

const isPlace = (place: unknown, list: unknown[]) => Number.isInteger(place) && (place as number) in list;

/** Whether a saved question has everything that is shown. */
export const isItem = (item: MekItem) =>
  [item?.id, item?.topic, item?.text].every((text) => typeof text === "string") &&
  Array.isArray(item.options) &&
  item.options.every((option) => typeof option?.why === "string" && Array.isArray(option.words) && option.words.every((word) => typeof word === "string")) &&
  isPlace(item.answer, item.options) &&
  Array.isArray(item.glossary) && item.glossary.every((entry) => typeof entry?.word === "string" && typeof entry.meaning === "string");

/** Whether a saved round can be shown. */
export const isSession = (session: Session | null) => {
  if (session === null) return true;
  const { title, items, orders, picks, current, startedAt, seconds } = session;
  return ["undefined", "number"].includes(typeof seconds) && typeof title === "string" && typeof startedAt === "number" &&
    [items, orders, picks].every((list) => Array.isArray(list) && list.length === items.length) &&
    items.every(isItem) && isPlace(current, items) &&
    orders.every((order, i) => Array.isArray(order) && order.length === items[i]!.options.length && order.every((option) => isPlace(option, items[i]!.options))) &&
    picks.every((pick, i) => pick === null || isPlace(pick, items[i]!.options));
};

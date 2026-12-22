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
  /** Set when a test has been handed in. */
  finishedAt?: number;
}

export function newSession(
  start: { mode: Session["mode"]; title: string; items: MekItem[]; exam?: number },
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

export const secondsLeft = (session: Session, now: number) =>
  Math.max(0, EXAM_SECONDS - Math.floor((now - session.startedAt) / 1000));

export const secondsUsed = (session: Session) =>
  Math.min(EXAM_SECONDS, Math.round(((session.finishedAt ?? session.startedAt) - session.startedAt) / 1000));

export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/** Whether a saved round can be shown. */
export const isSession = (session: Session | null) =>
  session === null ||
  (Array.isArray(session.items) && session.items.length > 0 && session.items.every((item) => typeof item?.text === "string" && Array.isArray(item.options)) &&
    session.orders?.length === session.items.length && session.picks?.length === session.items.length && session.current in session.items);

import { useEffect } from "react";
import { addAnswers, estimatedTime, TIMED_SINCE, type Days } from "../core/days.ts";
import type { Deck } from "../core/memory.ts";
import { isPlayed, PLAYED_KEY, type Played } from "./duels.ts";
import { isPassResults, PASS_RESULTS_KEY, type PassResult } from "./run.ts";
import { CARDS_KEY, DAYS_KEY, emptyProgress, isDays, isDeck, isProgress, load, MEMORY_KEY, save, TIME_KEY } from "./store.ts";

/** Remembers that the visitor has answered something today. */
export const countAnswers = (count = 1) => {
  if (count > 0) save(DAYS_KEY, addAnswers(load<Days>(DAYS_KEY, {}, isDays), Date.now(), count));
};

/** Remembers that a word card was answered today. Words that only were put among the repetitions do not count. */
export const countCard = () => save(CARDS_KEY, addAnswers(load<Days>(CARDS_KEY, {}, isDays), Date.now(), 1));

/** Fills in the days before the time was measured. Saved, since the traces disappear as the words are repeated. */
export function fillOldTime() {
  const saved = load<Days>(TIME_KEY, {}, isDays);
  const old = Object.entries(estimatedTime([
    ...Object.values(load<Deck>(MEMORY_KEY, {}, isDeck)).flatMap(({ added, last_review }) => [{ at: added }, { at: last_review }]),
    ...load("luckan.progress", emptyProgress, isProgress).exams,
    ...load<PassResult[]>(PASS_RESULTS_KEY, [], isPassResults),
    ...load<Played[]>(PLAYED_KEY, [], isPlayed).map(({ at, me }) => ({ at, seconds: me.seconds })),
  ])).filter(([day, seconds]) => day < TIMED_SINCE && seconds > (saved[day] ?? 0));
  if (old.length) save(TIME_KEY, { ...saved, ...Object.fromEntries(old) });
}

/** Someone who has not touched the page for this long has probably left. It has to leave room for reading a text. */
const IDLE = 3 * 60_000;
const STEP = 5_000;
/** How many seconds may wait to be saved. */
const HELD = 30;
const SIGNS = ["pointerdown", "pointermove", "keydown", "wheel", "scroll", "touchmove"] as const;

/** Counts the time per day while the visitor practises: only when the page is in view and somebody is there. */
export function useStudyTime(running: boolean) {
  useEffect(() => {
    if (!running) return;
    let seen = Date.now();
    let last = seen;
    let held = 0;
    const keep = () => {
      const seconds = Math.floor(held);
      if (seconds < 1) return;
      held -= seconds;
      save(TIME_KEY, addAnswers(load<Days>(TIME_KEY, {}, isDays), Date.now(), seconds));
    };
    const count = () => {
      const now = Date.now();
      // A computer that has been asleep gives one long step, which is left out.
      if (now - seen < IDLE && now > last) held += Math.min(now - last, 2 * STEP) / 1000;
      last = now;
    };
    const step = () => {
      if (document.hidden) return;
      count();
      if (held >= HELD) keep();
    };
    const sign = () => { seen = Date.now(); };
    const turn = () => {
      if (document.hidden) {
        count();
        keep();
      } else seen = last = Date.now();
    };
    const timer = setInterval(step, STEP);
    for (const name of SIGNS) addEventListener(name, sign, { passive: true, capture: true });
    document.addEventListener("visibilitychange", turn);
    return () => {
      clearInterval(timer);
      for (const name of SIGNS) removeEventListener(name, sign, { capture: true });
      document.removeEventListener("visibilitychange", turn);
      if (!document.hidden) count();
      keep();
    };
  }, [running]);
}

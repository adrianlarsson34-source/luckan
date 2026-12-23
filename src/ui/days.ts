import { useEffect } from "react";
import { addAnswers, type Days } from "../core/days.ts";
import { DAYS_KEY, isDays, load, save, TIME_KEY } from "./store.ts";

/** Remembers that the visitor has answered something today. */
export const countAnswers = (count = 1) => {
  if (count > 0) save(DAYS_KEY, addAnswers(load<Days>(DAYS_KEY, {}, isDays), Date.now(), count));
};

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

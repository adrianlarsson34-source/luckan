import { useEffect, useState } from "react";
import { useTime } from "./Pace.tsx";
import { clock } from "./session.ts";
import { useStored } from "./store.ts";

export const HIDDEN_KEY = "luckan.dolj-klocka";
const USED_KEY = "luckan.ovningstid";

/** The time with a button that hides it. The choice holds for every clock on the site. */
function Face({ time, low = false }: { time: string; low?: boolean }) {
  const [hidden, setHidden] = useStored(HIDDEN_KEY, false);
  return (
    <span className="timer">
      {!hidden && <strong className={low ? "clock low" : "clock"} role="timer">{time}</strong>}
      <button type="button" className="plain" onClick={() => setHidden(!hidden)}>{hidden ? "Visa klockan" : "Dölj"}<span className="sr">{!hidden && " klockan"}</span></button>
    </span>
  );
}

/** Counts down to a time in milliseconds. It goes on when it is hidden. */
export function Countdown({ until, low, onEnd }: { until: number; /** Seconds left when it turns red. */ low: number; onEnd(): void }) {
  const [now, setNow] = useState(Date.now);
  const left = Math.max(0, Math.ceil((until - now) / 1000));
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (left === 0) onEnd();
  }, [left, onEnd]);
  return <Face time={clock(left)} low={left < low} />;
}

/** Time spent on the latest rounds. Kept in the tab, so that it survives a reload. */
function used(): Record<string, number> {
  try {
    return JSON.parse(sessionStorage.getItem(USED_KEY) ?? "{}") as Record<string, number>;
  } catch {
    return {};
  }
}

/** Counts up while the visitor practises, and stands still when the page is not in view. */
export function Stopwatch({ round, minutes, done }: { /** Tells the rounds apart. */ round: string; /** The time the exam gives for as many questions. */ minutes: number; done: boolean }) {
  const { times } = useTime();
  const [spent, setSpent] = useState(() => used()[round] ?? 0);
  useEffect(() => {
    if (done) return;
    let last = Date.now();
    let total = used()[round] ?? 0;
    setSpent(total);
    const count = () => {
      const now = Date.now();
      if (!document.hidden) total += Math.min(now - last, 1500);
      last = now;
      setSpent(total);
      try {
        sessionStorage.setItem(USED_KEY, JSON.stringify(Object.fromEntries([...Object.entries(used()).filter(([id]) => id !== round).slice(-3), [round, total]])));
      } catch {
        // The clock still works, but starts over after a reload.
      }
    };
    const timer = setInterval(count, 500);
    return () => {
      clearInterval(timer);
      // The last part of a second, which adds up when every question stops the clock.
      count();
    };
  }, [round, done]);
  return <Face time={`${clock(Math.floor(spent / 1000))} av ${Math.round(minutes * times)} min`} />;
}

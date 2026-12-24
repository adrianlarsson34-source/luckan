import { useEffect, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { duelCode } from "./duels.ts";
import { calm, toTop } from "./motion.ts";
import { CALM, READING, viewFromHash, VIEWS } from "./views.ts";

/** The number of the day here, which changes while a page is left open. */
const today = () => new Date().setHours(0, 0, 0, 0);
const onNewDay = (check: () => void) => {
  const timer = setInterval(check, 30_000);
  document.addEventListener("visibilitychange", check);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", check);
  };
};

/** Some links lead to a part of a page, which follows after a slash: #sa-funkar/repetition. */
const toPart = () => {
  const [view, name] = location.hash.slice(1).split("/");
  const part = ["sa-funkar", "provguide", "start"].includes(view!) && name && document.getElementById(name);
  if (part) part.scrollIntoView({ behavior: "instant" });
  else toTop();
};

/** Which page to show, the challenge in the address if there is one, and which day it is. A new day opens the page anew. */
export function useRoute() {
  const [view, setView] = useState(viewFromHash);
  const [challenge, setChallenge] = useState(duelCode);
  const day = useSyncExternalStore(onNewDay, today);

  // Someone may come straight to a part of a page through a link. After a reload the browser has already gone back to the right place.
  useEffect(() => {
    if (!scrollY) toPart();
  }, []);

  useEffect(() => {
    let shown = -Infinity;
    let moving: ViewTransition | null = null;
    /** The animation a press landed on. */
    let pressed: ViewTransition | null = null;
    const show = () => {
      shown = performance.now();
      flushSync(() => {
        setView(viewFromHash());
        setChallenge(duelCode());
      });
      toPart();
      document.querySelector("main")?.focus({ preventScroll: true });
    };
    // The new page opens like a gap in the old one, where the browser can animate it.
    let from = viewFromHash();
    const onHash = () => {
      const [old, next] = [from, viewFromHash()];
      from = next;
      // Opening or closing a text stays on the same page, which takes care of it.
      if (old === next && READING.includes(next)) return;
      if (!document.startViewTransition || calm() || CALM.some((pages) => pages.includes(old) && pages.includes(next))) return show();
      // A new change of page cuts the animation short, which is not an error.
      const opening = document.startViewTransition(show);
      moving = opening;
      opening.ready.catch(() => {});
      void opening.finished.finally(() => { if (moving === opening) moving = null; });
    };
    // A click that was meant for the old page is left out: before anyone can have seen the new one, or the second half
    // of a double click. Any other click works while the page opens. The browser gives those to the document itself,
    // since the animation lies on top, so they are passed on to what is under the pointer.
    const onClick = (event: MouseEvent) => {
      const since = event.timeStamp - shown;
      if (event.detail > 0 && since < (event.detail > 1 ? 600 : 150)) {
        event.preventDefault();
        event.stopPropagation();
      } else if (pressed && event.target === document.documentElement) {
        const { clientX, clientY } = event;
        pressed.skipTransition();
        void pressed.finished.then(() => document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>("a, button, label, summary")?.click());
      }
      pressed = null;
    };
    const onPress = () => { pressed = moving; };
    window.addEventListener("hashchange", onHash);
    window.addEventListener("pointerdown", onPress, true);
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("pointerdown", onPress, true);
      window.removeEventListener("click", onClick, true);
    };
  }, []);

  useEffect(() => {
    document.title = view === "start" ? "Axiom, träna inför högskoleprovet" : `${view === "framsteg" ? "Statistik" : VIEWS[view]} | Axiom`;
  }, [view]);

  return { view, challenge, day };
}

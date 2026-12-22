import { useEffect, useState } from "react";

const BUILD = import.meta.env.VITE_BUILD as string;
const PAUSE = 5 * 60 * 1000;

/** Offers to load the page again when a newer version has been published since it was opened. */
export function Fresh() {
  const [old, setOld] = useState(false);
  useEffect(() => {
    if (!BUILD) return;
    let asked = 0;
    const ask = async () => {
      if (document.hidden || Date.now() - asked < PAUSE) return;
      asked = Date.now();
      try {
        const answer = await fetch(`./version.json?${asked}`, { cache: "no-store" });
        const { build } = (await answer.json()) as { build?: string };
        if (build && build !== BUILD) setOld(true);
      } catch {
        // Offline: ask another time.
      }
    };
    void ask();
    const timer = setInterval(ask, PAUSE);
    document.addEventListener("visibilitychange", ask);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", ask);
    };
  }, []);
  // The address is changed too, since the browser may keep the old page for some minutes.
  const again = () => location.replace(`${location.pathname}?${Date.now()}${location.hash}`);
  return old && (
    <p className="fresh" role="status">Sidan har uppdaterats. <button type="button" className="main" onClick={again}>Ladda om</button></p>
  );
}

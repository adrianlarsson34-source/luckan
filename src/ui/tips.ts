import { useEffect, useState } from "react";

/** Outside the visitor's own progress on purpose, so it is neither copied, synced nor cleared with it. */
export const TIPS_KEY = "luckan-tips-pa";

/** The remark bubble is shown on devices that have once opened the site with #tips at the end of the address. */
const wanted = () => {
  try {
    if (location.hash === "#tips") {
      localStorage.setItem(TIPS_KEY, "1");
      history.replaceState(null, "", "#start");
    }
    return localStorage.getItem(TIPS_KEY) === "1";
  } catch {
    return false;
  }
};

export function useTips() {
  const [on, setOn] = useState(wanted);
  useEffect(() => {
    const look = () => setOn(wanted());
    window.addEventListener("hashchange", look);
    return () => window.removeEventListener("hashchange", look);
  }, []);
  return [on, () => setOn(false)] as const;
}

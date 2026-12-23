import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./ui/App.tsx";
import { Broken } from "./ui/Broken.tsx";
import { moveIn, moveOut } from "./ui/move.ts";
import { useTips } from "./ui/tips.ts";
import { DAYS_KEY, readText } from "./ui/store.ts";
import { startSync, SYNC } from "./ui/sync.ts";
import { loadWords } from "./ui/words.tsx";
import "./ui/style.css";

/** Colour proposals, only in the copy that is not public. */
const Looks = import.meta.env.MODE === "single" ? lazy(async () => ({ default: (await import("./ui/Looks.tsx")).Looks })) : null;

const TipsPanel = lazy(async () => ({ default: (await import("./ui/Tips.tsx")).Tips }));
/** Remarks from the owner of the site. Visitors never load it. */
function Remarks() {
  const [on, close] = useTips();
  return on && <Suspense><TipsPanel close={close} /></Suspense>;
}

if (SYNC) {
  await moveIn();
  await startSync();
}
const leaving = !SYNC && (await moveOut());

if (!leaving) createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Broken whole><App /></Broken>
    <Remarks />
    {Looks && <Suspense><Looks /></Suspense>}
  </StrictMode>,
);

// Keeps a copy for use without a connection. Late, so that it does not compete with the page itself.
if (import.meta.env.VITE_BUILD && "serviceWorker" in navigator) {
  setTimeout(() => navigator.serviceWorker.register("./sw.js").catch(() => { /* The site works as before. */ }), 4000);
}

// Asks the browser not to clear what has been practised when it runs short of space. Firefox would show a question, so there it is left out.
if (readText(DAYS_KEY) && !navigator.userAgent.includes("Firefox")) void navigator.storage?.persist?.().catch(() => {});

// Fetched while the visitor looks around, so that the word pages open at once.
setTimeout(loadWords, 1500);

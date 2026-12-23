import { useEffect, useState } from "react";
import { HOME_KEY, useStored } from "./store.ts";

/** The event some browsers send when they can put the site on the home screen by themselves. */
interface InstallEvent extends Event { prompt(): Promise<unknown> }
let offer: InstallEvent | null = null;
addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  offer = event as InstallEvent;
  dispatchEvent(new Event("luckan-install"));
});

const APPLE = /iPhone|iPad/.test(navigator.userAgent);
/** The browsers inside other apps cannot do it. */
const INSIDE = /FBAN|FBAV|Instagram|Messenger/.test(navigator.userAgent);
const installed = () => matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

/** Shows how to put the site on the home screen of a phone. */
export function HomeScreen() {
  const [hidden, setHidden] = useStored(HOME_KEY, false);
  const [ready, setReady] = useState(offer);
  useEffect(() => {
    const look = () => setReady(offer);
    addEventListener("luckan-install", look);
    return () => removeEventListener("luckan-install", look);
  }, []);
  if (hidden || installed() || !matchMedia("(pointer: coarse) and (max-width: 760px)").matches) return null;
  return (
    <aside className="home-screen" aria-labelledby="home-screen">
      <h2 id="home-screen">Lägg Luckan på hemskärmen</h2>
      <p>Då öppnar du den med ett tryck, som en app.</p>
      {INSIDE ? (
        <p>Öppna först sidan i {APPLE ? "Safari" : "Chrome"}. Det går inte härifrån.</p>
      ) : APPLE ? (
        <>
          <ol>
            <li>Tryck på dela-knappen, fyrkanten med en pil uppåt. Ser du den inte, tryck på de tre prickarna först.</li>
            <li>Välj Lägg till på hemskärmen.</li>
          </ol>
          <p>Appen börjar om från noll. <a href="#framsteg">Spara en kopia</a> först och läs in den i appen, så följer allt du har övat med.</p>
        </>
      ) : !ready && <ol><li>Öppna webbläsarens meny.</li><li>Välj Lägg till på startskärmen.</li></ol>}
      <div className="go">
        {ready && !INSIDE && <button type="button" className="main" onClick={() => void ready.prompt()}>Lägg till</button>}
        <button type="button" className="plain" onClick={() => setHidden(true)}>Dölj</button>
      </div>
    </aside>
  );
}

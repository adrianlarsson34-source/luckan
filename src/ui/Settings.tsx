import { useState } from "react";
import { copy } from "./Broken.tsx";
import { Confirm } from "./Confirm.tsx";
import { useSound } from "./sound.ts";
import { erase, useAccount } from "./sync.ts";

/** Eight teeth around a hole. */
export const Gear = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="12" r="6.5" />
    <circle cx="12" cy="12" r="2.2" />
    {[0, 45, 90, 135, 180, 225, 270, 315].map((turn) => <path key={turn} d="M12 5.5V2.8" transform={`rotate(${turn} 12 12)`} />)}
  </svg>
);

/** What a visitor can change, and what they can do with everything that is saved about them. */
export function Settings() {
  const account = useAccount();
  const [sound, toggleSound] = useSound();
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <section className="page settings">
      <h1>Inställningar</h1>
      <div className="copy">
        <h2>Ljud</h2>
        <p>Korta ljud när du svarar och vänder kort.</p>
        <div className="go"><button type="button" className="quiet" aria-pressed={sound} onClick={toggleSound}>Ljud {sound ? "på" : "av"}</button></div>
      </div>
      <div className="copy">
        <h2>Mål</h2>
        <p>Dina mål för dagen och veckan ändrar du på <a href="#start">startsidan</a>.</p>
      </div>
      <div className="copy">
        <h2>Konto</h2>
        <p>{account ? <>Du är inloggad som <b>{account}</b>.</> : "Du övar utan konto. Med ett konto kan du fortsätta på en annan mobil eller dator."}</p>
        <div className="go"><a className="quiet" href="#konto">{account ? "Byt lösenord eller logga ut" : "Skapa konto eller logga in"}</a></div>
      </div>
      <div className="copy">
        <h2>Dina uppgifter</h2>
        <p>Hämta en fil med allt du har sparat, eller läs <a href="#integritet">vad vi sparar och varför</a>.</p>
        <div className="go"><button type="button" className="quiet" onClick={copy}>Hämta en kopia</button></div>
      </div>
      <div className="copy">
        <h2>Radera allt</h2>
        <p>Tar bort allt du har sparat{account && " och ditt konto"}, både här och på servern. Det går inte att ångra.</p>
        <div className="go"><Confirm className="quiet" label="Radera allt om mig" sure="Ja, radera allt" keep="Behåll" onConfirm={async () => setProblem(await erase())} /></div>
        {problem && <p role="alert">{problem}</p>}
      </div>
    </section>
  );
}

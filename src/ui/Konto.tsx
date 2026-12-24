import { useState, type FormEvent } from "react";
import { problemWith, SHORTEST } from "../core/password.ts";
import { Confirm } from "./Confirm.tsx";
import { downloadCopy } from "./download.ts";
import { enter, erase, leave, LOGIN, useAccount } from "./sync.ts";

export function Form({ path, action, busyText, onDone }: { path: "account" | "login"; action: string; busyText: string; onDone(): void }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const weak = path === "account" ? problemWith(String(data.get("password")), String(data.get("name"))) : null;
    setProblem(weak);
    if (weak) return;
    setBusy(true);
    const wrong = await enter(path, String(data.get("name")), String(data.get("password")));
    setBusy(false);
    setProblem(wrong);
    if (!wrong) onDone();
  };
  return (
    <form className="paper" onSubmit={submit}>
      <label>
        Användarnamn
        <input name="name" minLength={3} maxLength={60} required autoComplete="username" autoCapitalize="none" spellCheck={false} />
      </label>
      <label>
        Lösenord
        <input name="password" type="password" minLength={path === "account" ? SHORTEST : 1} maxLength={200} required autoComplete={path === "account" ? "new-password" : "current-password"} />
      </label>
      {path === "account" && (
        <>
          <p>Välj ett smeknamn och ett lösenord som du inte använder någon annanstans. Minst {SHORTEST} tecken, till exempel tre eller fyra ord efter varandra. Vi kan inte skicka ett nytt om du glömmer det, så låt webbläsaren spara det.</p>
          <p>Så här <a href="#integritet">hanterar vi dina uppgifter</a>. När du skapar ett konto gäller <a href="#villkor">användarvillkoren</a>.</p>
        </>
      )}
      {problem && <p role="alert">{problem}</p>}
      <button type="submit" className="main" disabled={busy}>{busy ? busyText : action}</button>
    </form>
  );
}

/** Deletes everything that is saved. */
function Erase({ account }: { account: string | null }) {
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <div className="copy">
      <h2>Dina uppgifter</h2>
      <p>Hämta en fil med allt du har sparat, eller läs <a href="#integritet">vad vi sparar och varför</a>.</p>
      <div className="go"><button type="button" className="quiet" onClick={downloadCopy}>Hämta en kopia</button></div>
      <h2>Radera allt</h2>
      <p>Tar bort allt du har sparat, både här och på servern. Det går inte att ångra.{account && " Är du inloggad på fler enheter behöver du radera där också, annars finns en kopia kvar i den webbläsaren."}</p>
      <div className="go"><Confirm className="quiet" label="Radera allt om mig" sure="Ja, radera allt" keep="Behåll" onConfirm={async () => setProblem(await erase())} /></div>
      {problem && <p role="alert">{problem}</p>}
    </div>
  );
}

function LoggedIn({ name, isNew }: { name: string; isNew: boolean }) {
  const [changing, setChanging] = useState(false);
  const [told, setTold] = useState<string | null>(null);
  return (
    <>
      <h1>Hej {name}</h1>
      <p className="lead">Allt du gör sparas automatiskt. Logga in med samma namn på en annan mobil eller dator, så fortsätter du där du var.</p>
      <div className="go">
        {isNew && <a className="main" href="#start">Börja öva</a>}
        <button type="button" className="quiet" onClick={async () => setTold(await leave())}>Logga ut</button>
        {!changing && <button type="button" className="quiet" onClick={() => { setChanging(true); setTold(null); }}>Byt lösenord</button>}
      </div>
      {changing && <NewPassword name={name} onDone={() => { setChanging(false); setTold("Lösenordet är bytt. Andra enheter är utloggade."); }} />}
      <p role="status">{told}</p>
    </>
  );
}

function NewPassword({ name, onDone }: { name: string; onDone(): void }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <form className="paper" onSubmit={async (event) => {
      event.preventDefault();
      const password = String(new FormData(event.currentTarget).get("password"));
      const weak = problemWith(password, name);
      setProblem(weak);
      if (weak) return;
      setBusy(true);
      const wrong = await enter("account", name, password);
      setBusy(false);
      setProblem(wrong);
      if (!wrong) onDone();
    }}>
      <input type="text" name="name" value={name} readOnly hidden autoComplete="username" />
      <label>
        Nytt lösenord
        <input name="password" type="password" minLength={SHORTEST} maxLength={200} required autoComplete="new-password" />
      </label>
      <p>Minst {SHORTEST} tecken. Andra enheter där du är inloggad loggas ut.</p>
      {problem && <p role="alert">{problem}</p>}
      <button type="submit" className="main" disabled={busy}>{busy ? "Sparar" : "Spara lösenordet"}</button>
    </form>
  );
}

export function Konto() {
  const account = useAccount();
  const path = location.hash === LOGIN ? "login" : "account";
  const [greeting, setGreeting] = useState(false);
  return (
    <section className="page konto">
      {account ? <LoggedIn name={account} isNew={greeting} /> : (
        <>
          <h1>{path === "account" ? "Skapa konto" : "Logga in"}</h1>
          <p className="lead">{path === "account"
            ? "Välj ett användarnamn och ett lösenord, så kan du fortsätta på vilken mobil eller dator som helst. Har du redan övat här följer det med."
            : "Då fortsätter du där du var. Har du övat i den här webbläsaren läggs det ihop med ditt konto."}</p>
          <nav className="switch" aria-label="Har du ett konto?">
            <a href="#konto" aria-current={path === "account" ? "page" : undefined}>Skapa konto</a>
            <a href={LOGIN} aria-current={path === "login" ? "page" : undefined}>Logga in</a>
          </nav>
          <div className="two-up">
          <Form path={path} action={path === "account" ? "Skapa konto" : "Logga in"} busyText={path === "account" ? "Skapar kontot" : "Loggar in"} onDone={() => setGreeting(true)} />
          <aside className="follows">
            <h2>Det här följer med dig</h2>
            <ul><li>Orden du har lärt dig</li><li>Dina resultat och dina fel</li><li>Dagar i rad och dina mål</li></ul>
            <p>Du behöver bara namn och lösenord. Vi frågar inte efter din mejl.</p>
          </aside>
          </div>
          <p className="lead">Du kan också <a href="#start">öva utan konto</a>. Då sparas det du övar här i webbläsaren och på vår server, men du kommer bara åt det från den här webbläsaren.</p>
        </>
      )}
      <Erase account={account} />
    </section>
  );
}

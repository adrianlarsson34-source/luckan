import { useState, type FormEvent } from "react";
import { Confirm } from "./Confirm.tsx";
import { enter, erase, leave, useAccount } from "./sync.ts";

const SHORTEST = 8;

function Form({ path, action, busyText, onDone }: { path: "account" | "login"; action: string; busyText: string; onDone(): void }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setProblem(null);
    const wrong = await enter(path, String(data.get("name")), String(data.get("password")));
    setBusy(false);
    setProblem(wrong);
    if (!wrong) onDone();
  };
  return (
    <form className="paper" onSubmit={submit}>
      <label>
        Namn
        <input name="name" minLength={3} maxLength={60} required autoComplete="username" autoCapitalize="none" spellCheck={false} />
      </label>
      <label>
        Lösenord
        <input name="password" type="password" minLength={path === "account" ? SHORTEST : 1} maxLength={200} required autoComplete={path === "account" ? "new-password" : "current-password"} />
      </label>
      {path === "account" && <p>Minst {SHORTEST} tecken. Välj gärna ett smeknamn, vi behöver inte veta vem du är. Vi har ingen e-post till dig och kan därför inte skicka ett nytt lösenord, så låt gärna telefonen spara det.</p>}
      {problem && <p role="alert">{problem}</p>}
      <button type="submit" className="main" disabled={busy}>{busy ? busyText : action}</button>
    </form>
  );
}

/** Deletes everything that is saved. */
function Erase() {
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <div className="copy">
      <h2>Radera allt</h2>
      <p>Tar bort allt du har sparat, både här och på servern. Det går inte att ångra.</p>
      <div className="go"><Confirm className="quiet" label="Radera allt om mig" sure="Ja, radera allt" keep="Behåll" onConfirm={async () => setProblem(await erase())} /></div>
      {problem && <p role="alert">{problem}</p>}
    </div>
  );
}

function LoggedIn({ name }: { name: string }) {
  const [changing, setChanging] = useState(false);
  const [told, setTold] = useState<string | null>(null);
  return (
    <>
      <h1>Hej {name}</h1>
      <p className="lead">Allt du gör sparas automatiskt. Logga in med samma namn på en annan mobil eller dator, så fortsätter du där du var.</p>
      <div className="go">
        <button type="button" className="quiet" onClick={async () => setTold(await leave())}>Logga ut</button>
        {!changing && <button type="button" className="quiet" onClick={() => { setChanging(true); setTold(null); }}>Byt lösenord</button>}
      </div>
      {changing && <NewPassword name={name} onDone={() => { setChanging(false); setTold("Lösenordet är bytt."); }} />}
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
      {problem && <p role="alert">{problem}</p>}
      <button type="submit" className="main" disabled={busy}>{busy ? "Sparar" : "Spara lösenordet"}</button>
    </form>
  );
}

export function Konto() {
  const account = useAccount();
  const [path, setPath] = useState<"account" | "login">("account");
  return (
    <section className="page konto">
      {account ? <LoggedIn name={account} /> : (
        <>
          <h1>Fortsätt på alla dina enheter</h1>
          <p className="lead">I den här webbläsaren sparas allt redan, utan konto. Vill du fortsätta på en annan mobil eller dator behöver vi känna igen dig, och då räcker ett namn och ett lösenord.</p>
          <div className="switch" role="group" aria-label="Har du ett konto?">
            <button type="button" aria-pressed={path === "account"} onClick={() => setPath("account")}>Skapa konto</button>
            <button type="button" aria-pressed={path === "login"} onClick={() => setPath("login")}>Logga in</button>
          </div>
          <Form key={path} path={path} action={path === "account" ? "Skapa konto" : "Logga in"} busyText={path === "account" ? "Skapar kontot" : "Loggar in"} onDone={() => {}} />
        </>
      )}
      <Erase />
    </section>
  );
}

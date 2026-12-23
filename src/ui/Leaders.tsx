import { useEffect, useState, type FormEvent } from "react";
import { LISTED, LONGEST_NAME, SHOWN, type BoardAnswer } from "../core/board.ts";
import { durationText } from "../core/days.ts";
import { BeadBar } from "./BeadBar.tsx";
import { Remark } from "./Remark.tsx";
import { ask, useAccount } from "./sync.ts";

const PROBLEMS: Record<string, string> = {
  taken: "Namnet är upptaget. Välj ett annat.",
  name: `Det namnet går inte att använda. Välj ett med 2 till ${LONGEST_NAME} bokstäver eller siffror, utan telefonnummer och webbadresser.`,
  no_box: "Gör en övning först, så kan du vara med.",
};

/** The list from the server. Undefined while it is on its way, null if it did not come. */
function useBoard() {
  const [board, setBoard] = useState<BoardAnswer | null | undefined>(undefined);
  useEffect(() => {
    let here = true;
    void ask<BoardAnswer>("board", {}).then((answer) => { if (here) setBoard("top" in answer ? answer : null); });
    return () => { here = false; };
  }, []);
  return [board, setBoard] as const;
}

/** The first three, and the visitor's own place, on the start page. The whole list is at #topplista. */
export function TopThree() {
  const [board] = useBoard();
  if (!board) return null;
  const { top, me } = board;
  const rows = top.slice(0, 3).map((one, i) => ({ ...one, place: i + 1 }));
  if (me?.place && me.place > 3) rows.push({ name: me.name, seconds: me.seconds, place: me.place });
  const most = Math.max(1, ...rows.map(({ seconds }) => seconds));
  return (
    <section className="top-three" aria-labelledby="top-three">
      <h2 id="top-three">Pluggat mest i veckan</h2>
      {rows.length > 0 && <ol>{rows.map(({ name, seconds, place }) => <li key={name} className={name === me?.name ? "mine" : undefined}><i>{place}</i><b>{name}</b><BeadBar share={seconds / most} own={me ? name === me.name : place === 1} /><span>{durationText(seconds)}</span></li>)}</ol>}
      <a href="#topplista">{me ? "Se hela listan" : rows.length ? "Var med på listan" : "Bli den första på listan"}</a>
    </section>
  );
}

/** Those who have practised most this week. Nobody is shown without having chosen it. */
export function Leaders() {
  const [board, setBoard] = useBoard();
  const account = useAccount();
  const [all, setAll] = useState(false);
  const [naming, setNaming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  if (!board) return <section className="page"><h1>Pluggat mest i veckan</h1>{board === null && <p className="lead">Listan kunde inte hämtas just nu. Försök igen om en stund.</p>}</section>;
  const { top, me } = board;

  const send = async (body: { join: string } | { leave: true }) => {
    setBusy(true);
    setProblem(null);
    const answer = await ask<BoardAnswer>("board", body, true);
    setBusy(false);
    if (!("top" in answer)) return setProblem(PROBLEMS[answer.error ?? ""] ?? "Det gick inte just nu. Försök igen om en stund.");
    setBoard(answer);
    setNaming(false);
  };
  const join = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void send({ join: String(new FormData(event.currentTarget).get("nick")) });
  };
  const shown = top.slice(0, all ? LISTED : SHOWN);
  const most = Math.max(1, ...shown.map(({ seconds }) => seconds));
  const outside = me && (me.place === null || me.place > shown.length);
  return (
    <section className="leaders page" aria-labelledby="leaders">
      <header>
        <h1 id="leaders">Pluggat mest i veckan</h1>
        <p>Listan börjar om varje måndag.</p>
      </header>
      <div>
      {top.length > 0 ? (
        <ol>
          {shown.map(({ name, seconds }, i) => (
            <li key={name} className={name === me?.name ? "mine" : undefined}><i>{i + 1}</i><b>{name}</b><BeadBar share={seconds / most} own={me ? name === me.name : !i} /><span>{durationText(seconds)}</span></li>
          ))}
          {outside && <li className="mine"><i>{me.place ?? "–"}</i><b>{me.name}</b><BeadBar share={me.seconds / most} own={true} /><span>{durationText(me.seconds)}</span></li>}
        </ol>
      ) : <p>{me ? "Ingen har pluggat än den här veckan. Bli den första." : "Ingen är med än den här veckan. Bli den första."}</p>}
      {top.length > SHOWN && <button type="button" className="quiet" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Visa färre" : "Visa fler"}</button>}
      {top.length > 0 && <Remark open="Anmäl ett olämpligt namn" label="Vilket namn gäller det, och vad är fel med det?" note="Vi ser inte vem du är." />}
      </div>
      <div>
      {!me || naming ? (
        <form onSubmit={join}>
          <label htmlFor="nick">Ditt användarnamn på listan</label>
          <div>
            <input id="nick" name="nick" defaultValue={me?.name} minLength={2} maxLength={LONGEST_NAME} required autoComplete="off" spellCheck={false} />
            <button type="submit" className="main" disabled={busy}>{me ? "Byt namn" : "Var med"}</button>
          </div>
          <p>Alla kan se namnet och hur länge du har pluggat i veckan. Välj ett smeknamn. Du kan lämna listan när du vill. Är du under 13 år behöver en vårdnadshavare säga ja. <a href="#integritet">Mer om dina uppgifter</a></p>
        </form>
      ) : (
        <p className="own">
          <button type="button" className="plain" onClick={() => { setNaming(true); setProblem(null); }}>Byt namn</button>
          <button type="button" className="plain" disabled={busy} onClick={() => void send({ leave: true })}>Lämna listan</button>
        </p>
      )}
      {problem && <p role="alert">{problem}</p>}
      {!account && <p className="gain"><a href="#konto">Skapa ett konto</a> så räknas tiden från både mobilen och datorn, och din plats följer med.</p>}
      </div>
    </section>
  );
}

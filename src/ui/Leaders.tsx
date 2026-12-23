import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { LISTED, LONGEST_NAME, SHOWN, type BoardAnswer } from "../core/board.ts";
import { durationText } from "../core/days.ts";
import { Remark } from "./Remark.tsx";
import { ask, useAccount } from "./sync.ts";

const PROBLEMS: Record<string, string> = {
  taken: "Namnet är upptaget. Välj ett annat.",
  name: `Det namnet går inte att använda. Välj ett med 2 till ${LONGEST_NAME} bokstäver eller siffror, utan telefonnummer och webbadresser.`,
  no_box: "Gör en övning först, så kan du vara med.",
};

/** Those who have practised most this week. Nobody is shown without having chosen it. */
export function Leaders({ onChange }: { onChange?: (() => void) | undefined }) {
  const [board, setBoard] = useState<BoardAnswer | null>(null);
  const account = useAccount();
  const [all, setAll] = useState(false);
  const [naming, setNaming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    let here = true;
    void ask<BoardAnswer>("board", {}).then((answer) => { if (here && "top" in answer) setBoard(answer); });
    return () => { here = false; };
  }, []);
  // The beads behind the rows have to find their new places.
  useEffect(() => onChange?.(), [board, all, onChange]);
  // Without a connection there is nothing to show.
  if (!board) return null;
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
    <section className="leaders tall wrap" aria-labelledby="leaders">
      <header>
        <h2 id="leaders">Pluggat mest i veckan</h2>
        <p>Listan börjar om varje måndag.</p>
      </header>
      <div>
      {top.length > 0 ? (
        <ol data-beads="rows">
          {shown.map(({ name, seconds }, i) => (
            <li key={name} className={name === me?.name ? "mine" : undefined}><i>{i + 1}</i><b>{name}</b><div className="track-row" data-share={seconds / most} data-own={name === me?.name || (!me && !i) ? "" : undefined} style={{ "--share": seconds / most } as CSSProperties} /><span>{durationText(seconds)}</span></li>
          ))}
          {outside && <li className="mine"><i>{me.place ?? "–"}</i><b>{me.name}</b><div className="track-row" data-share={me.seconds / most} data-own="" style={{ "--share": me.seconds / most } as CSSProperties} /><span>{durationText(me.seconds)}</span></li>}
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

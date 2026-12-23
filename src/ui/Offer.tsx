import { useState } from "react";
import type { Days } from "../core/days.ts";
import { type Declined, decline, mayOffer, NEVER_ASKED } from "../core/offer.ts";
import { Form } from "./Konto.tsx";
import { DAYS_KEY, isDays, isDeclined, OFFER_KEY, useStored } from "./store.ts";
import { LOGIN, SYNC, useAccount } from "./sync.ts";

/** After a round: suggests an account to someone who has none. Nothing is closed to those who say no. */
export function Offer() {
  const account = useAccount();
  const [days] = useStored<Days>(DAYS_KEY, {}, isDays);
  const [declined, setDeclined] = useStored<Declined>(OFFER_KEY, NEVER_ASKED, isDeclined);
  const [open, setOpen] = useState(false);
  const [made, setMade] = useState(false);
  const practised = Object.values(days).filter((count) => count > 0).length;
  if (!SYNC) return null;
  if (made) return <aside className="offer konto" role="status"><h2>Kontot är klart</h2><p>Logga in med samma namn och lösenord på din mobil eller dator, så fortsätter du där du är nu.</p></aside>;
  if (account || !mayOffer(declined, practised)) return null;
  return (
    // Keys pressed here must not answer the question above.
    <aside className="offer konto" aria-labelledby="offer" onKeyDown={(event) => event.stopPropagation()}>
      <h2 id="offer">Vill du ha det här på alla dina enheter?</h2>
      <p>Skapa ett gratis konto, så kan du öva på mobilen och datorn och ha allt samlat. Det räcker med ett användarnamn och ett lösenord. Det du just gjorde följer med.</p>
      {open && <Form path="account" action="Skapa konto" busyText="Skapar kontot" onDone={() => setMade(true)} />}
      <div className="go">
        {!open && <button type="button" className="main" onClick={() => setOpen(true)}>Skapa konto</button>}
        <button type="button" className="quiet" onClick={() => setDeclined(decline(declined, practised))}>Senare</button>
      </div>
      <p>Har du redan ett? <a href={LOGIN}>Logga in</a></p>
    </aside>
  );
}

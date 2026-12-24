import { fromExams, total } from "virtual:front";
import { CONTACT } from "./share.ts";

/** Full prices for courses before the exam in April 2027, read on the sellers' own pages: a web course at HPGuiden and at Allakando, and two days live at Allakando. */
const PRICES = [{ name: "Intensivkurs, två dagar", price: 4995 }, { name: "Webbkurs till vårprovet", price: 2990 }, { name: "Axiom", price: 0 }];
const CHECKED = "24 december 2026";
const crowns = (price: number) => `${price.toLocaleString("sv-SE")} kr`;

/** What others charge, as bars that turn into a sign for "equal". */
export function Prices() {
  return (
    <section className="tall wrap idea" id="iden">
      <div className="two">
        <div>
          <div className="figure" data-beads="prices" data-prices={PRICES.map(({ price }) => price).join()} aria-hidden="true" />
          <div className="under-bars">
            <ul>{PRICES.map(({ name, price }) => <li key={name}><b>{crowns(price)}</b>{name}</li>)}</ul>
            <p aria-hidden="true">Samma chans för alla</p>
          </div>
        </div>
        <header>
          <h2>Samma prov. Helt olika pris.</h2>
          <p className="lead">Alla skriver samma högskoleprov, men alla har inte råd med samma kurs. Därför kostar Axiom 0 kr, för alla och för allt.</p>
          <p className="lead">Hur bra det går ska bero på hur mycket du övar, inte på vad du kan betala.</p>
          <p className="fine">Exempel på ordinarie priser hos svenska företag inför provet i april 2027. Vi kollade dem den {CHECKED}.</p>
        </header>
      </div>
    </section>
  );
}

/** The number of parts of old exams under Provpass. A test keeps it true. */
export const OLD_PASSES = 112;

/** What the visitor gets here. */
export function Reasons() {
  const reasons = [
    { big: "0 kr", name: "Allt är öppet", text: "Ingen låst del, ingen provperiod och inget kort att fylla i. Du får allt från första klicket." },
    { big: total.toLocaleString("sv-SE"), name: "Svåra ord", text: `${fromExams.toLocaleString("sv-SE")} av dem har kommit på riktiga prov. Orden kommer tillbaka lagom till att du håller på att glömma dem.` },
    { big: String(OLD_PASSES), name: "Gamla provpass", text: "Du fyller i svaren hos oss. Vi rättar direkt och visar din normerade poäng, hur varje del gick och vad du ska öva på." },
    { big: "4 av 4", name: "Svar som förklaras", text: "I varje MEK-uppgift får du veta varför det rätta svaret passar, och varför de tre andra inte gör det." },
    { big: "1 klick", name: "Så börjar du", text: "Du behöver inget konto för att öva. Skaffa ett gratis om du vill fortsätta på en annan mobil eller dator." },
    { big: "80 min", name: "Förlängd tid", text: "Skriver du provet med förlängd tid kan du öva med det också. Du väljer själv innan du startar klockan." },
  ];
  return (
    <section className="wrap reasons" id="darfor">
      <h2>Därför ska du öva på Axiom</h2>
      <ul>{reasons.map(({ big, name, text }) => <li key={name}><b>{big}</b><h3>{name}</h3><p>{text}</p></li>)}</ul>
      <p className="lead">Saknar du något? Mejla <a href={`mailto:${CONTACT}`}>{CONTACT}</a>, så försöker vi bygga det.</p>
    </section>
  );
}

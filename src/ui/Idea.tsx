import { fromExams } from "virtual:front";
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
    { big: "0 kr", name: "Hela sidan är gratis", text: "Ingen låst del, ingen provperiod och inget kort att fylla i." },
    { big: fromExams.toLocaleString("sv-SE"), name: "Ord från riktiga högskoleprov", text: "De äldsta är från 1977 och de nyaste från i höstas. Du repeterar varje ord precis när du är på väg att glömma det, så att det sitter på provdagen." },
    { big: String(OLD_PASSES), name: "Gamla provpass som rättas direkt", text: "Du ser vilken poäng det motsvarar, vilken del som drog ner den och vad du ska öva på till nästa gång." },
    { big: "2,0", name: "En plan för ditt mål", text: "Välj vilken poäng du vill ha. Vi räknar ut hur många ord du behöver ta om dagen fram till provet." },
    { big: "Dina fel", name: "Öva bara på det du inte kan", text: "Vi samlar allt du svarar fel på, från alla delar. Du gör om uppgifterna tills listan är tom." },
    { big: "1 mot 1", name: "Tävla mot en kompis", text: "Skicka en länk, så får ni samma 20 frågor på tid. Sedan ser ni vem som vann." },
  ];
  return (
    <section className="wrap reasons" id="darfor">
      <h2>Därför ska du öva på Axiom</h2>
      <ul>{reasons.map(({ big, name, text }) => <li key={name}><b>{big}</b><h3>{name}</h3><p>{text}</p></li>)}</ul>
      <p className="lead">Saknar du något? Mejla <a href={`mailto:${CONTACT}`}>{CONTACT}</a>, så försöker vi bygga det.</p>
    </section>
  );
}

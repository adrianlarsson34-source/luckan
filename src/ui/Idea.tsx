import { fromExams, total } from "virtual:front";
import { number } from "./format.tsx";
import { CONTACT } from "./share.ts";

/** Full prices for courses before the exam in April 2027, read on the sellers' own pages: a web course at HPGuiden and at Allakando, and two days live at Allakando. */
const PRICES = [{ name: "Intensivkurs, två dagar", price: 4995 }, { name: "Webbkurs till vårprovet", price: 2990 }, { name: "Axiom", price: 0 }];
const CHECKED = "24 december 2026";
const crowns = (price: number) => `${number(price)} kr`;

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

/** What the site is built on. Every sentence here has to be true of the studies that are linked, and of what the site does. */
export function Research() {
  return (
    <section className="wrap reasons research" id="forskningen">
      <header>
        <h2>Utbildning ska bygga på forskning</h2>
        <p className="lead">Mycket annat som är viktigt bygger på den senaste forskningen. Det borde utbildning också göra. Så har vi byggt Axiom.</p>
      </header>
      <ul>
        <li><h3>Försök minnas</h3><p>Du lär dig mer av att försöka komma på svaret än av att läsa om det. Därför får du försöka själv innan du ser svaret.</p></li>
        <li><h3>Sprid ut det</h3><p>Det du repeterar med pauser emellan sitter längre. Därför räknar Axiom ut när varje ord ska komma tillbaka.</p></li>
        <li><h3>Få veta varför</h3><p>Det hjälper mer att få en förklaring än att bara få veta rätt eller fel. Därför förklaras svaren i MEK, läsning och matte.</p></li>
      </ul>
      <p className="fine">Läs själv: <a href="https://www.nature.com/articles/s44159-022-00089-1" target="_blank" rel="noopener">forskningsöversikt om att minnas och sprida ut</a> (2022) och <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC6987456" target="_blank" rel="noopener">sammanställning av 435 studier om återkoppling</a> (2020). <a href="#sa-funkar">Så funkar Axiom</a></p>
    </section>
  );
}

/** The number of parts of old exams under Provpass. A test keeps it true. */
const OLD_PASSES = 112;

/** The questions of our own that explain their answers: MEK, reading and maths. A test keeps it true. */
const EXPLAINED = 884;

/** What others put on their start pages and we have too. Only what is true of the site may stand here. */
const INCLUDED = [
  { href: "#verbal", name: "Alla åtta delprov", text: "ORD, LÄS, MEK och ELF i den verbala delen. XYZ, KVA, NOG och DTK i matten." },
  { href: "#sa-funkar/forklaringar", name: "Förklaringar till svaren", text: `Våra ${EXPLAINED} uppgifter i MEK, läsning och matte förklarar varför svaret är rätt.` },
  { href: "#provpass", name: "Hela provpass på tid", text: "40 uppgifter på 55 minuter, precis som på provdagen." },
  { href: "#framsteg", name: "Din ungefärliga poäng", text: "Se var du ligger mellan 0,0 och 2,0 på båda delarna och hela provet, och hur det ändras vecka för vecka." },
  { href: "#trana", name: "Uppgifter på din nivå", text: "MEK kan bli svårare när du svarar rätt och lättare när du svarar fel." },
  { href: "#verbal/i-dag", name: "Mål för varje dag", text: "Bestäm själv hur mycket du vill öva, och se hur många dagar i rad du klarar." },
  { href: "#uppgifter", name: "Tips för provet", text: "Lär dig hur du tar dig an uppgifterna, delar upp tiden och pluggar smart." },
  { href: "#sa-funkar", name: "Mobil och dator", text: "Inget att ladda ner. När du har öppnat sidan en gång kan du öva även utan internet." },
  { href: "#om", name: "Inget konto, ingen reklam", text: "Börja direkt. Skaffa ett konto först om du vill fortsätta på en annan enhet." },
];

/** What the visitor gets here. */
export function Reasons() {
  const reasons = [
    { big: "0 kr", name: "Hela sidan är gratis", text: "Ingen låst del, ingen provperiod och inget kort att fylla i." },
    { big: number(total), name: "Ord att öva på", text: `${number(fromExams)} av dem har kommit på riktiga högskoleprov, från 1977 till i höstas. Du repeterar varje ord precis när du är på väg att glömma det, så att det sitter på provdagen.` },
    { big: String(OLD_PASSES), name: "Gamla provpass som rättas direkt", text: "Du ser vilken poäng det motsvarar, vilken del som drog ner den och vad du ska öva på till nästa gång." },
    { big: "2,0", name: "En plan för ditt mål", text: "Välj vilken poäng du vill ha. Vi räknar ut hur många ord du behöver ta om dagen fram till provet." },
    { big: "Dina fel", name: "Öva bara på det du inte kan", text: "Vi samlar allt du svarar fel på, från alla delar. Du gör om uppgifterna tills listan är tom." },
    { big: "1 mot 1", name: "Tävla mot en kompis", text: "Skicka en länk, så får ni samma 20 frågor på tid. Sedan ser ni vem som vann." },
  ];
  return (
    <section className="wrap reasons" id="darfor">
      <h2>Därför ska du öva på Axiom</h2>
      <ul>{reasons.map(({ big, name, text }) => <li key={name}><b>{big}</b><h3>{name}</h3><p>{text}</p></li>)}</ul>
      <h3 className="also-in">Det här ingår också</h3>
      <ul className="included">{INCLUDED.map(({ href, name, text }) => <li key={name}><h4><a href={href}>{name}</a></h4><p>{text}</p></li>)}</ul>
      <p className="lead">Har du hittat ett fel eller saknar du något? Mejla <a href={`mailto:${CONTACT}`}>{CONTACT}</a>, så rättar vi felet eller bygger det du saknar.</p>
    </section>
  );
}

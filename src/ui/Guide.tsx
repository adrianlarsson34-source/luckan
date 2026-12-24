import { dayKey } from "../core/days.ts";
import { EXAMS, midnight } from "../core/exams.ts";
import { DAY_TIPS, MoreTips } from "./MoreTips.tsx";

const FACTS = [
  { figure: "160", text: "uppgifter räknas. Hälften är verbala: ord, läsförståelse, MEK och engelska." },
  { figure: "55 min", text: "per provpass, och fem pass på en dag." },
  { figure: "0", text: "minuspoäng. Gissa alltid hellre än att lämna tomt." },
  { figure: "8 år", text: "kan du använda resultatet, och det är ditt bästa som gäller." },
];

const DAY = [
  ["08.10", "Legitimation och plats i salen"], ["09.00", "Provpass 1"], ["10.30", "Provpass 2"], ["12.00", "Provpass 3"],
  ["13.05", "Lunch"], ["14.00", "Provpass 4"], ["15.30", "Provpass 5"], ["16.55", "Senast klart"],
] as const;

const FEE = "550 kronor";
const date = (day: string, how: Intl.DateTimeFormatOptions) => new Date(midnight(day)).toLocaleDateString("sv-SE", how);

/** The next exam, and how to sign up for it. */
function NextExam() {
  const today = dayKey(Date.now());
  const next = EXAMS.find(({ day }) => today <= day);
  if (!next) return null;
  const { day, opens, closes } = next;
  return (
    <p>
      <b>Nästa prov är {date(day, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}.</b>{" "}
      {today <= closes && `Anmälan är öppen från ${date(opens, { day: "numeric", month: "long" })} till ${date(closes, { day: "numeric", month: "long" })} på hogskoleprov.nu och kostar ${FEE}. Det går inte att anmäla sig i efterhand.`}
    </p>
  );
}

/** What the exam looks like, and what the day is like. */
export function Guide() {
  return (
    <section className="page how guide">
      <h1>Provet och provdagen</h1>
      <p className="lead">Så ser högskoleprovet ut, och så går dagen till.</p>
      <nav className="chips" aria-label="På den här sidan">
        <a href="#provguide/provet">Provet i korthet</a>
        <a href="#provguide/dagen">Provdagen</a>
      </nav>

      <section className="why-part" id="provet">
        <h2>Provet i korthet</h2>
        <ul className="figures">{FACTS.map(({ figure, text }) => <li key={figure}><b>{figure}</b><span>{text}</span></li>)}</ul>
        <p>Två av passen är verbala och två är kvantitativa, med matematik, logik och diagram. Det femte provar ut uppgifter till framtida prov och räknas inte. Du får inte veta vilket det är, så gör ditt bästa på alla. Här på Axiom övar du än så länge mest på den verbala halvan.</p>
      </section>

      <section className="why-part" id="dagen">
        <h2>Provdagen</h2>
        <NextExam />
        <p>Får man skriva flera gånger, och hur räknas poängen? Se <a href="fragor.html">vanliga frågor om högskoleprovet</a>.</p>
        <ol className="hours">{DAY.map(([time, what]) => <li key={time}><b>{time}</b><span>{what}</span></li>)}</ol>
        <ul className="advice">
          <li><strong>Ta med giltig legitimation.</strong> Har du svenskt personnummer måste den vara svensk, till exempel pass, körkort eller nationellt id-kort. Digital legitimation godkänns inte.</li>
          <li><strong>Kom i tid.</strong> Ingen släpps in efter att provet har börjat. Lokalen står i kallelsen, som kommer ungefär en vecka före.</li>
          <li><strong>Ät och drick på rasterna.</strong> Det är inte tillåtet att dricka under provpassen.</li>
        </ul>
        <MoreTips title="Så blir dagen lugnare" tips={DAY_TIPS} />
        <p>Tiderna gäller det vanliga provet. Det anpassade provet för den som har dyslexi eller synskada har längre pass. Allt praktiskt finns hos <a href="https://www.studera.nu/hogskoleprov/provdag/praktiskt/">studera.nu</a>.</p>
        <p>Vill du öva på riktiga prov? Tidigare högskoleprov med facit finns gratis på <a href="https://www.studera.nu/hogskoleprov/om/forbereda/tidigare/" target="_blank" rel="noopener">studera.nu</a>. Spara gärna ett eller två till de sista veckorna.</p>
        <div className="go"><a className="main" href="#helprov">Gör ett helt provpass</a></div>
      </section>
    </section>
  );
}

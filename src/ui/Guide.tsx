import { useState, type ReactNode } from "react";
import { dayKey } from "../core/days.ts";
import { EXAMS, midnight } from "../core/exams.ts";
import { PARTS, PER_PART, type PartId } from "../core/reading.ts";

const FACTS = [
  { figure: "160", text: "uppgifter räknas. Hälften är verbala: ord, läsförståelse, MEK och engelska." },
  { figure: "55 min", text: "per provpass, och fem pass på en dag." },
  { figure: "0", text: "minuspoäng. Gissa alltid hellre än att lämna tomt." },
  { figure: "8 år", text: "kan du använda resultatet, och det är ditt bästa som gäller." },
];

interface Example { text: ReactNode; ask?: string; lang?: string; options: { text: string; why: string }[]; answer: number }

/** Our own short examples, one per subtest. */
const TIPS: { id: PartId; title: string; steps: [string, string][]; trap: string; example: Example; practise: { href: string; text: string }[] }[] = [
  {
    id: "ord", title: "Ord",
    steps: [
      ["Svara innan du läser svaren.", "Säg vad ordet betyder med egna ord och leta sedan efter det svaret."],
      ["Kan du inte ordet, titta på delarna.", "Många ord är byggda av ordled som du känner igen. Tänk också efter om du har hört ordet i en mening."],
      ["Fastna inte.", "Här är det lättast att spara tid till texterna. Gissa och gå vidare om du inte vet."],
    ],
    trap: "Ett svar som liknar ordet till ljud eller stavning lockar, men hör ofta inte ihop med betydelsen.",
    example: {
      text: <b>antipati</b>, ask: "Vad betyder ordet?", answer: 2,
      options: [
        { text: "förgiftning", why: "Ett motgift kan heta antidot. Där finns samma anti-, men inte resten av ordet." },
        { text: "likgiltighet", why: "Det är apati, där a- betyder utan." },
        { text: "motvilja", why: "Anti- betyder mot och -pati känsla. En känsla emot något är motvilja." },
        { text: "medkänsla", why: "Det är empati eller sympati. De har samma slut men en annan början." },
        { text: "förhistoria", why: "Det för tankarna till antiken, men det är ett annat ord." },
      ],
    },
    practise: [{ href: "#ordkort", text: "Öva ord" }, { href: "#ordled", text: "Se ordleden" }],
  },
  {
    id: "las", title: "Läs",
    steps: [
      ["Läs frågan före texten.", "Då vet du vad du letar efter. Vänta med svarsförslagen, de kan leda tankarna fel."],
      ["Svara med egna ord först.", "Välj sedan det förslag som ligger närmast ditt eget svar."],
      ["Peka på stället.", "Rätt svar har alltid stöd i texten. Hittar du inget sådant ställe är svaret troligen fel."],
    ],
    trap: "Ett svar kan vara sant och ändå fel, om det inte svarar på frågan. Var också misstänksam mot svar som säger mer än texten gör.",
    example: {
      text: "Biblioteket förlängde öppettiderna i fjol. Antalet besök ökade med en tredjedel, medan antalet lån var detsamma som året innan.",
      ask: "Vad framgår av texten?", answer: 1,
      options: [
        { text: "Längre öppettider får fler att läsa böcker.", why: "Lånen ökade inte, och texten säger inget om hur mycket besökarna läste." },
        { text: "Ett besök ledde i genomsnitt till färre lån än förut.", why: "Fler besök och lika många lån ger färre lån per besök. Det står inte rakt ut, men det följer av texten." },
        { text: "Besökarna var nöjda med de nya tiderna.", why: "Det låter rimligt, men texten säger inget om vad besökarna tyckte." },
        { text: "Biblioteket borde köpa in fler böcker.", why: "Det är en åsikt som inte har stöd i texten." },
      ],
    },
    practise: [{ href: "#las", text: "Öva svenska texter" }],
  },
  {
    id: "mek", title: "MEK",
    steps: [
      ["Läs hela texten med luckan tom.", "Säg ett eget ord som skulle passa och jämför med förslagen."],
      ["Leta efter ledtråden.", "Ord som men, trots att och därför visar om luckan ska säga samma sak som resten eller tvärtom."],
      ["Börja med den säkraste luckan.", "Finns det flera luckor räcker det att ett ord är fel för att hela förslaget ska falla."],
    ],
    trap: "Ett ord kan ha rätt betydelse men inte gå att använda i just den meningen. Läs därför meningen en gång till med ordet på plats.",
    example: {
      text: <>Trots att kritikerna var <span className="gap" role="img" aria-label="lucka" /> i sina omdömen blev filmen en stor succé hos publiken.</>, answer: 3,
      options: [
        { text: "lyriska", why: "Lyrisk betyder här förtjust. Då finns ingen motsats, och ”trots att” blir konstigt." },
        { text: "fåtaliga", why: "Kritikerna kan vara få, men man kan inte vara fåtalig i sina omdömen." },
        { text: "ense", why: "Det säger inte vad de tyckte, så motsatsen till succén saknas." },
        { text: "skoningslösa", why: "”Trots att” kräver en motsats till succén, och hård kritik är just det." },
      ],
    },
    practise: [{ href: "#trana", text: "Öva MEK" }],
  },
  {
    id: "elf", title: "ELF",
    steps: [
      ["Gör som i Läs.", "Frågan först, sedan texten, och peka på stället som ger svaret."],
      ["Låt okända ord vara.", "Läs meningen klart. Oftast räcker resten för att förstå vad den går ut på."],
      ["I lucktexten, läs förbi luckan.", "Ledtråden står ofta i meningen efter, inte bara i den före."],
    ],
    trap: "Ett förslag som använder samma ord som texten känns tryggt, men rätt svar är ofta omskrivet med andra ord.",
    example: {
      text: <>The new bridge was meant to ease traffic in the town centre. Instead, queues became <span className="nowrap"><span className="gap" role="img" aria-label="gap" />,</span> and shops began to lose customers.</>, lang: "en", answer: 0,
      options: [
        { text: "longer", why: "Instead visar att det blev tvärtom mot planen, och att affärerna förlorade kunder stämmer med längre köer." },
        { text: "shorter", why: "Det var planen, men instead säger att det inte blev så." },
        { text: "rarer", why: "Det var också planen, men instead säger att det inte blev så." },
        { text: "calmer", why: "Lugnare köer hade varit en förbättring. Då passar varken instead eller att affärerna förlorade kunder." },
      ],
    },
    practise: [{ href: "#elf", text: "Öva engelska texter" }, { href: "#engelska", text: "Öva engelska ord" }],
  },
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

const LETTERS = "ABCDE";
function Try({ example: { text, ask, lang, options, answer } }: { example: Example }) {
  const [chosen, setChosen] = useState<number | null>(null);
  return (
    <div className="try guess">
      <p className="passage" lang={lang}>{text}</p>
      {ask && <p><b>{ask}</b></p>}
      <ol className="options one">
        {options.map((option, i) => {
          const state = chosen === null ? "" : i === answer ? " right" : i === chosen ? " wrong" : " out";
          return (
            <li key={option.text}>
              <button type="button" className={`option${state}`} disabled={chosen !== null} aria-pressed={i === chosen} onClick={() => setChosen(i)}>
                <b>{LETTERS[i]}</b><span lang={lang}>{option.text}</span>
              </button>
              {chosen !== null && <p className="because">{option.why}</p>}
            </li>
          );
        })}
      </ol>
      <p className="sr" role="status">{chosen !== null && (chosen === answer ? "Rätt." : `Fel. Rätt svar är ${LETTERS[answer]}.`)}</p>
    </div>
  );
}

const pace = (minutes: number) => {
  const seconds = (minutes * 60) / PER_PART;
  return seconds < 60 ? `${seconds} sekunder` : `drygt ${Math.floor(seconds / 60)} minuter`;
};

/** What the exam looks like, and how to think in each part of it. */
export function Guide() {
  return (
    <section className="page how guide">
      <h1>Provguide</h1>
      <p className="lead">Så ser högskoleprovet ut, och så tänker du på varje del. Prova ett exempel under varje rubrik.</p>
      <nav className="chips" aria-label="På den här sidan">
        <a href="#provguide/provet">Provet i korthet</a>
        {TIPS.map(({ id, title }) => <a key={id} href={`#provguide/tips-${id}`}>{title}</a>)}
        <a href="#provguide/dagen">Provdagen</a>
      </nav>

      <section className="why-part" id="provet">
        <h2>Provet i korthet</h2>
        <ul className="figures">{FACTS.map(({ figure, text }) => <li key={figure}><b>{figure}</b><span>{text}</span></li>)}</ul>
        <p>Två av passen är verbala och två är kvantitativa, med matematik, logik och diagram. Det femte provar ut uppgifter till framtida prov och räknas inte. Du får inte veta vilket det är, så gör ditt bästa på alla. Här på Luckan övar du på den verbala halvan.</p>
        <p>Ett verbalt pass har 40 uppgifter. Du bestämmer själv hur du lägger tiden, men så här brukar provet rekommendera:</p>
        <ol className="time-split" aria-label="Tid per del i ett verbalt pass">
          {PARTS.map(({ id, name, minutes }) => <li key={id} style={{ flexGrow: minutes }}><b>{name}</b><span>{minutes} min</span></li>)}
        </ol>
      </section>

      {TIPS.map(({ id, title, steps, trap, example, practise }) => {
        const { minutes } = PARTS.find((part) => part.id === id)!;
        return (
          <section className="why-part" id={`tips-${id}`} key={id}>
            <h2>{title}</h2>
            <p>{PER_PART} uppgifter på ungefär {minutes} minuter, alltså {pace(minutes)} per uppgift{minutes > 10 && " med läsningen inräknad"}.</p>
            <ol className="advice">{steps.map(([head, text]) => <li key={head}><strong>{head}</strong> {text}</li>)}</ol>
            <p className="trap"><b>Se upp.</b> {trap}</p>
            <Try example={example} />
            <div className="go">{practise.map(({ href, text }, i) => <a key={href} className={i ? "quiet" : "main"} href={href}>{text}</a>)}</div>
          </section>
        );
      })}

      <section className="why-part" id="dagen">
        <h2>Provdagen</h2>
        <NextExam />
        <ol className="hours">{DAY.map(([time, what]) => <li key={time}><b>{time}</b><span>{what}</span></li>)}</ol>
        <ul className="advice">
          <li><strong>Ta med giltig legitimation.</strong> Har du svenskt personnummer måste den vara svensk, till exempel pass, körkort eller nationellt id-kort. Digital legitimation godkänns inte.</li>
          <li><strong>Kom i tid.</strong> Ingen släpps in efter att provet har börjat. Lokalen står i kallelsen, som kommer ungefär en vecka före.</li>
          <li><strong>För över svaren medan du har tid.</strong> Bara det som står i svarshäftet räknas, och det ska vara ifyllt innan passet är slut.</li>
          <li><strong>Hoppa över det som är svårt.</strong> Gissa på allt som är kvar när det är några minuter kvar.</li>
          <li><strong>Ät och drick på rasterna.</strong> Det är inte tillåtet att dricka under provpassen.</li>
        </ul>
        <p>Tiderna gäller det vanliga provet. Det anpassade provet för den som har dyslexi eller synskada har längre pass. Allt praktiskt finns hos <a href="https://www.studera.nu/hogskoleprov/provdag/praktiskt/">studera.nu</a>.</p>
        <p>Vill du öva på riktiga prov? Tidigare högskoleprov med facit finns gratis på <a href="https://www.studera.nu/hogskoleprov/om/forbereda/tidigare/" target="_blank" rel="noopener">studera.nu</a>. Spara gärna ett eller två till de sista veckorna.</p>
        <div className="go"><a className="main" href="#helprov">Gör ett helt provpass</a></div>
      </section>
    </section>
  );
}

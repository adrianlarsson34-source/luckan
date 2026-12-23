import { useState, type ReactNode } from "react";
import { daysTo, MEMORY_DAY } from "../core/memory.ts";
import { PARTS, PER_PART, type PartId } from "../core/reading.ts";
import { Choose } from "./Choose.tsx";
import { useExam } from "./ExamDay.tsx";
import { BEHIND, HABIT_TIPS, MoreTips, PART_TIPS, STUCK } from "./MoreTips.tsx";

type Step = [head: string, text: string];
interface Example { text: ReactNode; ask?: string; lang?: string; options: { text: string; why: string }[]; answer: number }

/** Our own short examples, one per subtest. */
const TIPS: { id: PartId; title: string; steps: Step[]; trap: string; example: Example; practise: { href: string; text: string }[] }[] = [
  {
    id: "ord", title: "Ord",
    steps: [
      ["Svara innan du läser svaren.", "Säg först med egna ord vad ordet betyder. Välj sedan det förslag som ligger närmast det du sa."],
      ["Kan du inte ordet, titta på delarna.", "Många ord är byggda av delar som du känner igen från andra ord. Fundera också på om du har hört ordet i en mening."],
      ["Fastna inte.", "Vet du inte svaret, gissa och gå vidare. Tiden du sparar behöver du till texterna."],
    ],
    trap: "Välj inte ett svar bara för att det låter eller stavas som ordet. Ofta betyder det något helt annat.",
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
      ["Läs frågan före texten.", "Då vet du vad du letar efter när du läser. Vänta med svarsförslagen tills du har läst texten, för de felaktiga förslagen kan få dig att tro att något står där fast det inte gör det."],
      ["Svara med egna ord först.", "Bestäm vad du tycker att svaret är innan du tittar på förslagen. Välj sedan det förslag som ligger närmast."],
      ["Leta upp stället som ger svaret.", "Det rätta svaret går alltid att visa med något som står i texten. Hittar du inget ställe som stöder ditt svar är det troligen fel."],
    ],
    trap: "Ett förslag kan stämma med texten men ändå vara fel, om frågan gäller något annat. Se också upp med förslag som påstår mer än det som står i texten.",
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
      ["Läs hela texten innan du tittar på förslagen.", "Läs även det som står efter luckan. Tänk ut ett eget ord som skulle passa där och välj det förslag som betyder ungefär samma sak."],
      ["Leta efter ord som visar hur meningen hänger ihop.", "”Men” och ”trots att” visar att två saker går emot varandra. ”Därför” och ”eftersom” visar att det ena leder till det andra. Då vet du ungefär vad ordet i luckan måste betyda."],
      ["Finns det flera luckor, börja med den du är säkrast på.", "Stryk alla förslag som har fel ord i den luckan. Då har du färre kvar att välja mellan när du tar nästa lucka."],
    ],
    trap: "Ett ord kan betyda rätt sak men ändå inte gå att använda i meningen. Läs därför hela meningen med ordet på plats innan du bestämmer dig.",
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
      ["Läs frågan före texten.", "Gör på samma sätt som i de svenska texterna: läs frågan, läs texten och leta upp stället som ger svaret."],
      ["Stanna inte vid ord du inte kan.", "Läs meningen till slut. Oftast förstår du vad den handlar om ändå."],
      ["I texter med luckor, läs även meningen efter luckan.", "Det som visar vilket ord som passar står ofta där, och inte bara i meningen före."],
    ],
    trap: "Välj inte ett förslag bara för att det har samma ord som texten. Det rätta svaret säger ofta samma sak med andra ord.",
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

/** Works in every part. */
const ALWAYS: { head: string; text: string; example: string }[] = [
  {
    head: "Läs frågan noga, även de små orden",
    text: "Små ord som ”inte”, ”bäst” och ”främst” kan ändra hela frågan. Missar du ett sådant ord är det lätt att välja ett svar som stämmer med texten men inte med frågan.",
    example: "Frågan är ”Vilket påstående stämmer inte med texten?” Missar du ordet ”inte” letar du efter ett påstående som stämmer, och då väljer du fel.",
  },
  {
    head: "Tänk ut ett eget svar först",
    text: "Håll för svarsförslagen och säg ditt eget svar tyst för dig själv. Leta sedan efter det förslag som ligger närmast. De felaktiga förslagen är skrivna för att locka, och de lockar mindre när du redan vet vad du letar efter.",
    example: "Frågan är vad ”beskedlig” betyder, och du tänker ”snäll och lugn”. Då väljer du ”foglig”. Du går inte på ”tydlig”, fast ”beskedlig” låter som ”besked”.",
  },
  {
    head: "Stryk svaren som är fel",
    text: "Är du osäker, ta ett förslag i taget och fråga dig vad som är fel med det. Hittar du ett fel, dra ett streck över förslaget i provhäftet. Då har du färre kvar att välja mellan, även om du inte vet vilket som är rätt.",
    example: "Gissar du mellan fyra förslag har du 25 procents chans att få rätt. Har du strukit två av dem är chansen 50 procent.",
  },
  {
    head: "Hitta skillnaden mellan de två sista",
    text: "Ofta har du två förslag kvar som båda låter rätt. Säg med egna ord vad som skiljer dem åt. Gå sedan tillbaka till texten och se vilket av de två som stämmer med det som står där.",
    example: "Ett svar säger att metoden minskade problemet, ett annat att den löste det. Står det i texten att problemet blev mindre men finns kvar är det första rätt.",
  },
  {
    head: "Se upp med ord som ”alltid” och ”alla”",
    text: "Står det ”alltid”, ”aldrig”, ”alla” eller ”bara” i ett svar räcker det med ett enda undantag för att svaret ska vara fel. Välj ett sådant svar bara om det står lika bestämt i texten.",
    example: "I texten står det att de flesta sov bättre. Då är svaret ”alla sov bättre” fel.",
  },
  {
    head: "Kontrollera att hela svaret stämmer",
    text: "Många felaktiga svar börjar rätt och slutar fel. Läs varje förslag till sista ordet, och stryk det om någon del inte stämmer.",
    example: "En MEK-uppgift har två luckor. Det första ordet passar perfekt men det andra gör det inte. Då är hela förslaget fel.",
  },
  {
    head: "Kontrollera svaret innan du går vidare",
    text: "Läs frågan eller meningen en gång till och se att svaret passar. Det tar några sekunder och fångar många slarvfel. På orden räcker det med en snabb blick.",
    example: "I MEK läser du hela meningen med orden på plats. I Läs pekar du på stället i texten som ger svaret.",
  },
  {
    head: "Byt svar när du har ett skäl",
    text: "Många tror att första känslan alltid är bäst, men i studier går ändringar oftare från fel till rätt än från rätt till fel. Byt därför om du har upptäckt något nytt, men inte bara för att du är nervös.",
    example: "Du ser ett ”trots att” som du missade första gången. Det är ett bra skäl att byta.",
  },
];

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

const Steps = ({ steps }: { steps: Step[] }) => <ol className="advice">{steps.map(([head, text]) => <li key={head}><strong>{head}</strong> {text}</li>)}</ol>;

/** How to think in each part of the exam, one part at a time. */
export function Solving() {
  const [part, setPart] = useState<PartId | "alla">(() => TIPS.find(({ id }) => id === location.hash.split("/")[1])?.id ?? "alla");
  const tip = TIPS.find(({ id }) => id === part);
  const minutes = PARTS.find(({ id }) => id === part)?.minutes ?? 0;
  return (
    <section className="page how guide">
      <h1>Så löser du uppgifterna</h1>
      <Choose label="Del av provet" options={[{ id: "alla" as const, name: "Alla delar" }, ...TIPS.map(({ id, title }) => ({ id, name: title }))]} chosen={part} onChoose={setPart} />
      <section className="why-part" key={part}>
        {tip ? (
          <>
            <h2>{tip.title}</h2>
            <p>{PER_PART} uppgifter på ungefär {minutes} minuter, alltså {pace(minutes)} per uppgift{minutes > 10 && " med läsningen inräknad"}.</p>
            <Steps steps={tip.steps} />
            <p className="trap"><b>Se upp.</b> {tip.trap}</p>
            <Try example={tip.example} />
            <MoreTips {...PART_TIPS[tip.id]} />
            <div className="go">{tip.practise.map(({ href, text }, i) => <a key={href} className={i ? "quiet" : "main"} href={href}>{text}</a>)}</div>
          </>
        ) : (
          <>
            <h2>Fungerar i alla delar</h2>
            <ol className="advice shown">{ALWAYS.map(({ head, text, example }) => <li key={head}><h3>{head}</h3><p>{text}</p><p className="for-example"><b>Exempel.</b> {example}</p></li>)}</ol>
            <MoreTips title="När det kör ihop sig" tips={STUCK} />
            <p>Välj en del högst upp på sidan, så får du tips för just den och ett exempel att prova på.</p>
          </>
        )}
      </section>
    </section>
  );
}

const ORDERS: { id: string; name: string; parts: PartId[]; text: string }[] = [
  { id: "haftet", name: "Som i häftet", parts: ["ord", "las", "mek", "elf"], text: "Enklast. Du slipper bläddra och det är svårt att fylla i svaren på fel rad." },
  { id: "korta", name: "Korta delar först", parts: ["ord", "mek", "las", "elf"], text: "Hälften av uppgifterna är klara efter 11 minuter. Resten av tiden går till texterna. Bra om texterna brukar äta upp din tid." },
  { id: "engelska", name: "Engelska före svenska", parts: ["ord", "mek", "elf", "las"], text: "Bra om du har lättare för engelska texter. Då tar du dem medan du är pigg och har poängen i hamn." },
];

const TIMING: Step[] = [
  ["Börja med orden.", "Kan du inte ordet, titta snabbt på ordets delar och gissa sedan. Att sitta kvar hjälper sällan, och tiden du sparar behövs till texterna."],
  ["Fastna inte på en uppgift.", "Kommer du inte vidare efter en halv minut på ett ord, en minut på MEK eller två minuter på en textfråga: gissa, sätt ett kryss i provhäftet och gå vidare. Alla uppgifter ger lika mycket."],
  ["Titta på klockan när du byter del.", "Då vet du om du ligger rätt till. Tittar du efter varje uppgift blir du lätt stressad. Smarta och digitala klockor är inte tillåtna vid bänken."],
  ["För över svaren efter varje del.", "Bara det som står i svarshäftet räknas, och det ska vara ifyllt innan passet är slut."],
  ["Försök få två minuter över.", "Minuterna här ovanför fyller hela passet, så du behöver gå lite snabbare på orden eller MEK. Använd tiden du får över till uppgifterna du satte kryss vid. Fyll sedan i alla rader som är tomma, för fel svar ger inga minuspoäng."],
];

/** How to spend the 55 minutes of a part of the exam. */
export function Timing() {
  const [order, setOrder] = useState(ORDERS[0]!.id);
  const { parts, text } = ORDERS.find(({ id }) => id === order)!;
  let clock = 0;
  return (
    <section className="page how guide">
      <h1>Så räcker tiden</h1>
      <p className="lead">Ett verbalt pass har 40 uppgifter på 55 minuter. Du väljer själv i vilken ordning du gör dem.</p>
      <section className="why-part">
        <h2>Välj en ordning</h2>
        <Choose label="Ordning" options={ORDERS} chosen={order} onChoose={setOrder} />
        <ol className="time-split" aria-label="Tid per del i ett verbalt pass">
          {parts.map((id) => {
            const { name, minutes } = PARTS.find((part) => part.id === id)!;
            clock += minutes;
            return <li key={id} style={{ flexGrow: minutes }}><b>{name}</b><span>{minutes} min</span><span>klar {clock}</span></li>;
          })}
        </ol>
        <p>{text}</p>
        <p>Minuterna är det som provet brukar rekommendera. ”Klar” visar hur många minuter av passet som då har gått.</p>
      </section>
      <section className="why-part">
        <h2>Under passet</h2>
        <Steps steps={TIMING} />
        <MoreTips title="Om tiden inte går som du har tänkt" tips={BEHIND} />
        <div className="go"><a className="main" href="#helprov">Prova på ett helt provpass</a></div>
      </section>
    </section>
  );
}

const HABITS: Step[] = [
  ["Testa dig i stället för att läsa om.", "Försök minnas svaret innan du tittar. Det känns svårare, men sitter bättre än att läsa samma sak flera gånger."],
  ["Hellre lite varje dag än mycket på söndagen.", "Samma tid ger mer när den är utspridd på flera dagar."],
  ["Gå igenom varje fel.", "Säg med egna ord varför ditt svar var fel och vad som skulle ha lett dig rätt. Då är det lättare att undvika samma fel nästa gång."],
  ["Öva mest på det som går sämst.", "Alla delar är värda lika många poäng. Under Statistik ser du vilken del som går sämst."],
  ["Lär in utan klocka, öva sedan med.", "Lär dig först att lösa uppgifterna rätt. Tempot tränar du när du vet hur du ska tänka."],
];

const DAYS: { minutes: number; what: { minutes: number; name: string; href: string }[] }[] = [
  { minutes: 10, what: [{ minutes: 10, name: "Ordkort", href: "#ordkort" }] },
  { minutes: 20, what: [{ minutes: 10, name: "Ordkort", href: "#ordkort" }, { minutes: 10, name: "Tio MEK med genomgång", href: "#trana" }] },
  { minutes: 40, what: [{ minutes: 10, name: "Ordkort", href: "#ordkort" }, { minutes: 10, name: "Tio MEK med genomgång", href: "#trana" }, { minutes: 20, name: "Läsning, svenska ena dagen och engelska nästa", href: "#lasa" }] },
];

/** The parts of the time before the exam, by how many days before it each one ends. */
const PHASES = [
  { until: 43, name: "Bygg grunden", text: "Ta nya ord varje dag. Öva en del i taget utan klocka tills du vet hur du ska tänka." },
  { until: 15, name: "Öva i provets tempo", text: "Gör ett helt provpass i veckan på tid. Gå igenom felen samma dag, och öva på den svagaste delen resten av veckan." },
  { until: 2, name: "Repetera", text: "Ta inga nya ord. Repetera dem du har och gör ett par riktiga gamla prov, gärna klockan nio på morgonen." },
  { until: 1, name: "Dagen före", text: "Packa legitimationen, kolla vägen dit och lägg dig i tid. Det du hinner lära dig den dagen gör mindre nytta än sömnen." },
];
const written = (time: number) => new Date(time).toLocaleDateString("sv-SE", { day: "numeric", month: "long" });

/** What to do in the time that is left. What has already passed is not shown. */
function Plan() {
  const { time } = useExam();
  const left = time === null ? Infinity : daysTo(time, Date.now());
  const ahead = PHASES.filter(({ until }) => until <= left);
  if (!ahead.length) return null;
  // Noon, so that the day stays the same when the clocks change.
  const before = (days: number) => written(time! + MEMORY_DAY / 2 - days * MEMORY_DAY);
  return (
    <section className="why-part">
      <h2>En plan fram till provet</h2>
      <ol className="study-plan">
        {ahead.map(({ until, name, text }, i) => (
          <li key={name}>
            <small>{time === null ? (until > 1 ? `Till ${Math.round(until / 7) ? `${Math.round(until / 7)} veckor` : "två dagar"} före provet` : "Sista dagen") : until === 1 ? before(1) : i ? `Till ${before(until)}` : `Nu till ${before(until)}`}</small>
            <b>{name}</b>
            <p>{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** How to study for the exam. */
export function Studying() {
  const [minutes, setMinutes] = useState(20);
  const { what } = DAYS.find((day) => day.minutes === minutes)!;
  return (
    <section className="page how guide">
      <h1>Så pluggar du</h1>
      <section className="why-part">
        <h2>Hur lång tid har du i dag?</h2>
        <Choose label="Tid i dag" options={DAYS.map((day) => ({ id: day.minutes, name: `${day.minutes} minuter` }))} chosen={minutes} onChoose={setMinutes} />
        <ul className="to-study">{what.map(({ minutes: part, name, href }) => <li key={name}><a href={href}><b>{part} min</b><span>{name}</span></a></li>)}</ul>
      </section>
      <Plan />
      <section className="why-part">
        <h2>Det här ger mest</h2>
        <Steps steps={HABITS} />
        <p>De två första råden har starkast stöd i forskningen. I <a href="https://doi.org/10.1177/1529100612453266" target="_blank" rel="noopener">en genomgång av tio sätt att plugga</a> hamnade de överst, medan att läsa om och stryka under hamnade långt ner.</p>
        <MoreTips title="Fler sätt att få ut mer av tiden" tips={HABIT_TIPS} />
      </section>
    </section>
  );
}

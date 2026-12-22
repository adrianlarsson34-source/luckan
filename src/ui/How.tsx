import { useState, type ReactNode } from "react";
import { fromExams, total } from "virtual:front";
import { MEMORY_DAY, Rating, review, type Deck, type Grade } from "../core/memory.ts";
import { PARTS, PER_PART } from "../core/reading.ts";
import { decimal, estimate, VERBAL } from "../core/scale.ts";
import { range } from "./Scale.tsx";

const number = (value: number) => value.toLocaleString("sv-SE");
const days = (count: number) => (count < 1 ? "samma dag" : count === 1 ? "1 dag" : count < 60 ? `${count} dagar` : `${Math.round(count / 30)} månader`);

/** The questions, their short answers for the start page, and the part of the page that explains more. */
export const REASONS = [
  { id: "orden", question: "Varför just de här orden?", answer: `${number(fromExams)} av dem har kommit på riktiga högskoleprov. De flesta andra är valda för att likna dem.` },
  { id: "repetition", question: "Varför kommer orden tillbaka?", answer: "Det du repeterar flera gånger med längre och längre mellanrum sitter bättre än det du pluggar in på en kväll." },
  { id: "poang", question: "Hur räknas min poäng?", answer: `Vi räknar om din andel rätt till antal rätt av ${VERBAL.questions} och läser av den officiella tabellen från ${VERBAL.name}.` },
  { id: "forklaringar", question: "Varför förklaras även fel svar?", answer: "På provet är flera förslag nästan rätt. När du vet varför de faller är det lättare att se det nästa gång." },
  { id: "uppgifter", question: "Vem har gjort uppgifterna?", answer: "AI skriver dem. Sedan får andra AI-granskare lösa dem utan facit, och det som inte håller ändras eller stryks." },
] as const;

/** How common 959 single words from real exams are, in percent, by their Zipf frequency in wordfreq. */
const RARE = [["Vardagliga", 1], ["Ganska vanliga", 21], ["Ovanliga", 43], ["Mycket ovanliga", 29], ["Extremt ovanliga", 6]] as const;

const WORD = "exempel";
const START = new Date(2027, 0, 11, 12).getTime();

/** Lets the visitor try the real schedule on a made-up word. Each answer is given on the day the word comes back. */
function Rhythm() {
  const [answers, setAnswers] = useState<Grade[]>([Rating.Good, Rating.Good]);
  let deck: Deck = {};
  let now = START;
  const waits: { grade: Grade; wait: number }[] = [];
  for (const grade of answers) {
    deck = review(deck, WORD, grade, now);
    // Answers on the same day are given a few minutes apart, until the word is put off by days.
    for (let i = 0; i < 4 && deck[WORD]!.scheduled_days < 1; i++) deck = review(deck, WORD, Rating.Good, (now = deck[WORD]!.due));
    const wait = Math.max(1, deck[WORD]!.scheduled_days);
    waits.push({ grade, wait });
    now += wait * MEMORY_DAY;
  }
  const longest = Math.max(...waits.map(({ wait }) => wait));
  const full = answers.length >= 6;
  return (
    <div className="try">
      <p><b>Prova själv.</b> Låtsas att du övar på ett ord. Vad händer om du minns det, och om du glömmer?</p>
      <ol className="waits" aria-live="polite">
        {waits.map(({ grade, wait }, i) => (
          <li key={i} className={grade === Rating.Again ? "missed" : ""}>
            <span>{grade === Rating.Again ? "Glömde" : "Mindes"}</span>
            <i style={{ width: `${8 + 92 * Math.sqrt(wait / longest)}%` }} />
            <b>{days(wait)}</b>
          </li>
        ))}
      </ol>
      <div className="go">
        <button type="button" className="main" disabled={full} onClick={() => setAnswers([...answers, Rating.Good])}>Jag minns</button>
        <button type="button" className="quiet" disabled={full} onClick={() => setAnswers([...answers, Rating.Again])}>Jag glömmer</button>
        <button type="button" className="plain" onClick={() => setAnswers([Rating.Good])}>Börja om</button>
      </div>
    </div>
  );
}

/** Shows each step from a round of ten to a scaled score. */
function Points() {
  const [right, setRight] = useState(7);
  const guess = estimate(right, 10);
  return (
    <div className="try">
      <label>
        <span><b>Prova själv.</b> Du får {right} av 10 rätt.</span>
        <input type="range" min={0} max={10} value={right} onChange={(event) => setRight(Number(event.target.value))} />
      </label>
      <ol className="sum" aria-live="polite">
        <li><b>{right * 10} %</b><span>rätt</span></li>
        <li><b>{Math.round((right / 10) * VERBAL.questions)} av {VERBAL.questions}</b><span>om hela verbala delen gick lika bra</span></li>
        <li><b>ca {decimal(guess.score)}</b><span>enligt tabellen från {VERBAL.name}</span></li>
      </ol>
      <p>Tio uppgifter är få, så turen spelar in. Det troliga spannet är {range(guess)}. Ju fler uppgifter du gör, desto säkrare blir siffran.</p>
    </div>
  );
}

const Part = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => (
  <section className="why-part" id={id}>
    <h2>{title}</h2>
    {children}
  </section>
);

/** How the site works and why it is made that way. */
export function How() {
  return (
    <section className="page how">
      <h1>Så funkar Luckan</h1>
      <p className="lead">Här ser du hur de olika delarna fungerar, varför de är gjorda så och vad vi inte vet.</p>
      <nav className="chips" aria-label="På den här sidan">
        {REASONS.map(({ id, question }) => <a key={id} href={`#sa-funkar/${id}`}>{question}</a>)}
        <a href="#sa-funkar/klockan">Varför finns det en klocka?</a>
      </nav>

      <Part id="orden" title="Varför just de här orden?">
        <p>{number(fromExams)} av orden har kommit på riktiga högskoleprov mellan 2006 och 2026. De är märkta med vilket prov de kom på, och du får dem först när du repeterar.</p>
        <p>Vi har mätt hur vanliga provorden är i svenska texter. Nästan inget av dem är ett vardagsord, men de flesta är inte heller extremt ovanliga:</p>
        <ul className="rare">
          {RARE.map(([name, share]) => <li key={name}><span>{name}</span><i style={{ width: `${(100 * share) / 43}%` }} /><b>{share} %</b></li>)}
        </ul>
        <p>När vi väljer nya ord börjar vi där provorden är flest och tar det som liknar dem mest. Namn, vardagsord och smala facktermer väljs bort. Därför är det inte ord på måfå, utan ord av samma slag som på provet.</p>
        <p><b>Ingen kan veta vilka ord som kommer.</b> Därför övar du både på ord som har varit med förut och på nya ord av samma slag.</p>
      </Part>

      <Part id="repetition" title="Varför kommer orden tillbaka?">
        <p>Mycket av det du pluggar in kvällen före ett prov är borta några veckor senare. Det som sitter är det du har repeterat flera gånger, med allt längre mellanrum. Därför får varje ord ett eget schema som ändras efter hur du svarar. Ord du kan dyker upp allt mer sällan, så att tiden går till det du håller på att glömma.</p>
        <Rhythm />
        <p>Varje ord har en nivå. <b>Ny</b> har du inte sett än, <b>Övar</b> håller du på med, <b>Kan</b> klarar sig minst en dag och <b>Sitter</b> klarar sig minst tre veckor.</p>
        <p>Säg alltid först vad ordet betyder, vänd sedan kortet och svara ärligt. Trycker du ”Minns” på ett ord du gissade dröjer det för länge innan det kommer tillbaka. Har du ställt in en provdag kommer varje ord tillbaka en sista gång under de två veckorna före provet.</p>
        <details>
          <summary>Läs mer om metoden</summary>
          <p>Metoden heter FSRS och går att välja i <a href="https://docs.ankiweb.net/faqs/what-spaced-repetition-algorithm">Anki</a>, ett av de mest kända programmen för ordkort. Där finns även den äldre metoden SM-2. Den räknar med enklare regler från 1980-talet, medan FSRS är utprovad på svaren från tusentals Anki-användare.</p>
          <p>FSRS uppskattar hur stor chans du har att minnas varje ord just nu. När chansen har sjunkit till 90 procent visas ordet igen. I en <a href="https://expertium.github.io/Benchmark.html">jämförelse på 350 miljoner repetitioner</a> gissade FSRS bättre än SM-2 för nästan alla användare. Där hade FSRS anpassats efter varje persons tidigare svar. Luckan använder grundinställningen, som är lika för alla från början. Vi har gjort ett eget tillägg: missar du ett helt nytt ord flera gånger samma dag räknas bara det första svaret när vi bedömer hur svårt ordet är för dig. Den som skapade FSRS har varit med och gjort jämförelsen.</p>
          <p>Att det hjälper att försöka minnas och att sprida ut övningen har starkt stöd i forskningen. Här finns <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC10950551">en genomgång</a>.</p>
        </details>
      </Part>

      <Part id="poang" title="Hur räknas min poäng?">
        <p>Högskoleprovet ger en normerad poäng mellan 0,0 och 2,0. Hur många rätt som krävs ändras lite från prov till prov, eftersom proven är olika svåra.</p>
        <Points />
        <p>Det finns ingen officiell tabell för bara ord eller bara MEK, så poängen är vår uppskattning. I din nivå räknas bara första gången du ser en uppgift. Annars skulle du kunna höja den genom att göra om samma uppgifter.</p>
      </Part>

      <Part id="forklaringar" title="Varför förklaras även fel svar?">
        <p>I MEK och läsförståelse är de felaktiga förslagen ofta nästan rätt. Ett ord kan betyda rätt sak men inte gå att använda i meningen. Ett svar kan stämma med en del av texten men inte med frågan. Därför har varje förslag en egen förklaring, och i läsförståelsen markeras stället i texten där svaret finns.</p>
        <p>Ord du missar i ett ordtest läggs automatiskt bland dina repetitioner. Det gör även de svåra orden i en MEK-uppgift du svarar fel på, så att du får en ny chans.</p>
      </Part>

      <Part id="uppgifter" title="Vem har gjort uppgifterna?">
        <ol className="made">
          <li><b>AI skriver</b><span>Alla MEK-uppgifter och lästexter är nyskrivna i provets stil. {number(fromExams)} av {number(total)} ord har kommit på riktiga högskoleprov, och de får användas fritt.</span></li>
          <li><b>Andra löser utan facit</b><span>AI-granskare löser uppgifterna utan att se svaret. Tycker de att något annat stämmer ändras uppgiften eller stryks.</span></li>
          <li><b>Texterna jämförs</b><span>MEK-uppgifter och lästexter jämförs med gamla prov och miljontals webbsidor, så att de inte ligger för nära någon annans text.</span></li>
        </ol>
        <p><b>Det vi inte vet</b> är exakt hur svåra uppgifterna är, eftersom inga provdeltagare har testat dem än. Hittar du ett fel har du troligen rätt. Gör därför också riktiga gamla prov, som finns gratis på <a href="https://www.studera.nu/hogskoleprov/om/forbereda/tidigare/">studera.nu</a>.</p>
      </Part>

      <Part id="klockan" title="Varför finns det en klocka?">
        <p>På provet har du 55 minuter till 40 uppgifter, så det gäller att hålla tempot. Klockan visar hur lång tid som är rimlig för varje del. Blir du stressad kan du dölja den.</p>
        <ul className="times">
          {PARTS.map(({ id, name, minutes }) => <li key={id}><b>{minutes} min</b><span>{name}, {PER_PART} uppgifter</span></li>)}
        </ul>
      </Part>
      <div className="go"><a className="main" href="#mek">Öva MEK</a><a className="quiet" href="#ord">Öva ord</a></div>
    </section>
  );
}

/** Four of the questions in short on the start page. */
export function Reasons() {
  return (
    <section className="band reasons">
      <div className="tell">
        <h2>Så funkar Luckan</h2>
        <p className="big">Därför är sidan gjord så här.</p>
      </div>
      <ul>
        {REASONS.filter(({ id }) => id !== "forklaringar").map(({ id, question, answer }) => (
          <li key={id}><a href={`#sa-funkar/${id}`}><strong>{question}</strong><span>{answer}</span><b>Läs mer</b></a></li>
        ))}
      </ul>
    </section>
  );
}

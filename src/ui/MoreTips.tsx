import type { ReactNode } from "react";

export interface Tip { head: string; text: ReactNode; example?: string }

/** Tips that only show their headings, so that the page stays short. */
export function MoreTips({ title, tips }: { title: string; tips: readonly Tip[] }) {
  return (
    <section className="more-tips">
      <h2>{title}</h2>
      <ul>
        {tips.map(({ head, text, example }) => (
          <li key={head}>
            <details>
              <summary>{head}</summary>
              <p>{text}</p>
              {example && <p className="for-example"><b>Exempel.</b> {example}</p>}
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}

const Source = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noopener">{children}</a>;

/** More about each part of the exam. The examples are our own. */
export const PART_TIPS = {
  ord: {
    title: "När du inte kan ordet",
    tips: [
      { head: "Känns ordet positivt eller negativt?", text: "Ofta vet du om ett ord är något bra eller dåligt, även om du inte kan förklara det. Stryk de förslag som går åt fel håll.", example: "Du har hört ordet ”njugg” om någon, och det var ingen komplimang. Då kan du stryka ”generös”." },
      { head: "Har du hört ordet i ett uttryck?", text: "Kom på en mening eller ett uttryck där ordet brukar vara med. Då ser du vad det ungefär måste betyda.", example: "Du kan inte ”vederhäftig” men har hört ”en vederhäftig källa”. Då är ”trovärdig” en bra gissning." },
      { head: "Finns ordet i ett annat språk?", text: "Många svåra ord i svenskan kommer från latin eller franska och finns även i engelskan.", example: "Kan du engelskans ”eloquent” förstår du att ”elokvent” betyder vältalig." },
      { head: "Byt ut ordet mot svaret", text: "Säg en mening med ordet och sätt sedan in svaret i stället. Meningen ska betyda samma sak som förut.", example: "”Han bagatelliserade skadan och spelade vidare.” Sätter du in ”förstorade upp” blir meningen konstig. Med ”tonade ner” stämmer den." },
      { head: "Se upp så att du inte väljer motsatsen", text: "Ett förslag kan handla om rätt sak men betyda precis tvärtom. Det är lätt att välja det när man har bråttom.", example: "”Lakonisk” betyder kortfattad. ”Mångordig” handlar också om hur någon talar, men är motsatsen." },
    ],
  },
  las: {
    title: "Så klarar du olika sorters frågor",
    tips: [
      { head: "Frågor om något som står i texten", text: "Leta upp meningen som ger svaret och läs även meningarna före och efter. Ett ”men” eller ”dock” strax efteråt kan ändra svaret.", example: "”Metoden är billig. Dock fungerar den sällan.” Läser du bara första meningen tror du att skribenten gillar metoden." },
      { head: "Frågor om vad hela texten handlar om", text: "Sammanfatta texten i en enda mening innan du tittar på förslagen. Stryk sedan förslag som bara handlar om ett av styckena.", example: "En text om hur städer växer nämner cyklar i ett stycke. Då är ”Fler borde cykla” inte det som hela texten handlar om." },
      { head: "Frågor om något som inte sägs rakt ut", text: "Fråga dig om svaret följer av det som står, eller om det bara är något som skulle kunna vara så. Är det bara möjligt, välj ett annat svar.", example: "”Den här gången kom tåget i tid.” Då förstår du att tåget har varit sent förut. Att det alltid är sent kan du inte veta." },
      { head: "Frågor om vad skribenten tycker", text: "Skilj på det skribenten själv tycker och det som andra i texten tycker. Ord som ”tyvärr” och ”äntligen” visar ofta skribentens egen åsikt.", example: "”Enligt kritikerna är förslaget naivt.” Det är kritikerna som tycker så. Skribenten kan tycka tvärtom." },
      { head: "Frågor om vad ett ord betyder i texten", text: "Sätt in varje förslag i meningen och läs den. Ordets vanligaste betydelse är inte alltid den som gäller i texten.", example: "”Hon fick gehör för sin idé.” Här handlar ”gehör” inte om musik, utan om att andra lyssnade på henne." },
      { head: "Långa texter", text: "Skriv två eller tre ord bredvid varje stycke om vad det handlar om. Då hittar du snabbt tillbaka när du ska svara.", example: "”Bakgrund”, ”problemet”, ”två lösningar”, ”vad hon själv tycker”." },
    ],
  },
  mek: {
    title: "Ledtrådar att leta efter",
    tips: [
      { head: "Ord som visar en motsats", text: "Leta efter ”men”, ”trots att”, ”däremot” och ”i stället för”. Då ska ordet i luckan gå emot något annat i texten.", example: "”Privat är hon blyg, men på scenen är hon ____.” Ordet måste betyda motsatsen till blyg, till exempel ”utåtriktad”." },
      { head: "Ord som visar en orsak", text: "Leta efter ”eftersom”, ”därför” och ”så att”. Då ska den ena delen av meningen förklara den andra.", example: "”Eftersom källorna var ____ gick det inte att lita på slutsatsen.” Ordet måste förklara varför man inte kan lita på den, till exempel ”bristfälliga”." },
      { head: "En förklaring efter luckan", text: "Ibland förklaras ordet i luckan direkt efteråt, till exempel efter ett kolon eller efter ”det vill säga”.", example: "”Han var känd för att vara ____: han bjöd aldrig någon på något.” Förklaringen visar att ordet ska betyda snål." },
      { head: "Ord som visar att något blir starkare", text: "Efter ”till och med” och ”rentav” kommer något som är starkare än det som stod före.", example: "”Kritiken var hård, rentav ____.” Där passar ”skoningslös” men inte ”försiktig”." },
      { head: "Ord som brukar stå tillsammans", text: "Vissa ord hör ihop i svenskan. Säg uttrycket tyst för dig själv och lyssna efter om det låter som något man brukar säga.", example: "Man ”fattar” ett beslut och ”drar” en slutsats. Man ”drar” inte ett beslut." },
      { head: "Det lilla ordet efter luckan", text: "Titta på om det står ”av”, ”på”, ”för” eller något liknande efter luckan. Alla ord går inte att använda med alla sådana småord.", example: "Står det ”på” efter luckan kan ”inriktad” passa, men inte ”intresserad”. Det heter ”intresserad av”." },
    ],
  },
  elf: {
    title: "Fler tips för engelskan",
    tips: [
      { head: "Lär dig orden som används i frågorna", text: "Då vet du direkt om du ska leta efter något som står i texten eller något du ska förstå mellan raderna.", example: "”According to the text” betyder ”enligt texten”. ”Imply” och ”suggest” betyder ”antyda”, och ”main point” är det viktigaste i texten." },
      { head: "Lär dig orden som binder ihop meningar", text: "De är få men visar hur hela texten hänger ihop, både i de långa texterna och i texterna med luckor.", example: "”However” betyder ”däremot”, ”hence” betyder ”därför”, ”whereas” betyder ”medan” och ”unless” betyder ”om inte”." },
      { head: "Se upp med ord som liknar svenska ord", text: "Några engelska ord ser ut som svenska men betyder något annat.", example: "”Eventually” betyder ”till slut”, inte ”eventuellt”. ”Actual” betyder ”verklig”, inte ”aktuell”. ”Sensible” betyder ”förnuftig”, inte ”känslig”." },
      { head: "Förstå ett okänt ord av resten av meningen", text: "Fråga dig om ordet ska betyda samma sak som något annat i meningen eller tvärtom. Det räcker ofta för att kunna svara.", example: "”The once bustling harbour is now deserted.” ”Once” och ”now” visar en förändring. Hamnen är öde nu, så ”bustling” måste betyda ungefär livlig." },
      { head: "Tänk på vilka ord som hör ihop", text: "I texter med luckor kan det lilla ordet efter luckan avgöra vad som passar.", example: "Det heter ”rely on”, ”capable of” och ”responsible for”." },
      { head: "Läs hela texten med dina svar", text: "Ett ord kan passa i sin egen mening men inte med resten av texten. Läs därför allt från början när du har fyllt i luckorna.", example: "Har du valt ett ord som säger att priserna steg kan texten inte sedan förklara varför allt blev billigare." },
    ],
  },
} satisfies Record<string, { title: string; tips: Tip[] }>;

export const STUCK: Tip[] = [
  { head: "Om du blir stressad", text: "Lägg ner pennan, titta upp och andas ut långsamt några gånger. Ta sedan en uppgift som du vet att du klarar, så kommer du i gång igen." },
  { head: "Om du inte förstår en text", text: "Läs första meningen i varje stycke och försök säga vad texten handlar om. Gå sedan till frågorna och läs noga bara där svaren verkar finnas. Du behöver inte förstå allt för att kunna svara." },
  { head: "Om ett pass gick dåligt", text: "Tänk inte mer på det under rasten. Det kan ha varit passet som inte räknas, och de andra passen är lika mycket värda som förut." },
];

export const BEHIND: Tip[] = [
  { head: "Du har kommit efter", text: "Gör klart orden och MEK först. De går på mindre än en minut per uppgift, medan en textfråga tar drygt två minuter. Alla ger lika mycket.", example: "Du har åtta minuter kvar, tio MEK och en lång text. Med MEK hinner du tio uppgifter. Med texten hinner du tre eller fyra." },
  { head: "Du hinner inte läsa hela texten", text: "Läs frågan och leta i texten efter namn, årtal och ord som finns i den. Läs sedan noga runt det stället. Gör så bara när tiden håller på att ta slut, för det är lätt att missa sammanhanget." },
  { head: "Fem minuter kvar", text: "Fyll först i ett svar på varje tom rad. Använd sedan tiden till den uppgift som du är närmast att lösa.", example: "Gissar du på åtta uppgifter med fyra förslag får du i genomsnitt två rätt. Lämnar du dem tomma får du noll." },
  { head: "Du har tid över", text: "Kontrollera först att varje svar står på rätt rad i svarshäftet. Gå sedan tillbaka till uppgifterna du satte kryss vid." },
];

export const HABIT_TIPS: Tip[] = [
  { head: "Bestäm när och var du ska öva", text: <>Koppla övningen till något du redan gör varje dag. I <Source href="https://cancercontrol.cancer.gov/brp/research/constructs/implementation-intentions">en sammanställning av 94 studier</Source> nådde de som hade gjort en sådan plan oftare sina mål.</>, example: "”När jag har satt mig på bussen repeterar jag fem ord.”" },
  { head: "Skriv upp dina fel", text: "Skriv en rad om varje fel: vad du missade och vad du ska göra nästa gång. Läs listan innan du övar. Ser du samma fel flera gånger vet du vad du ska träna på.", example: "”MEK: såg inte ’trots att’. Nästa gång letar jag efter sådana ord först.”" },
  { head: "Hitta på en egen mening med ordet", text: "Gör det med ord som inte vill fastna. Välj något eller någon du känner till, så är meningen lättare att komma ihåg.", example: "”Min bror är lakonisk. Han svarar bara ’ok’ på långa meddelanden.”" },
  { head: "Blanda delarna när du kan grunderna", text: "På provet byter du mellan ord, texter och MEK i samma pass. Öva därför på att byta.", example: "Ta tio ord, fem MEK och en text i stället för tjugo MEK." },
  { head: "Gör övningsprov, särskilt om du brukar bli nervös", text: <>I <Source href="https://link.springer.com/article/10.1007/s10648-023-09801-w">en sammanställning av 24 studier</Source> minskade nervositeten inför prov när man hade fått göra övningsprov. Börja gärna med ett kort MEK-pass och ta ett helt provpass senare.</> },
  { head: "Läs svårare texter på fritiden", text: "Då möter du svåra ord i riktiga meningar och vänjer dig vid att läsa länge.", example: "Läs en ledare eller en kulturartikel på svenska ena dagen och en längre artikel på engelska nästa." },
  { head: "Offra inte sömnen", text: <>Sömnbrist gör det svårare att lära sig nya saker, och även att minnas det man nyss har lärt sig. Det visar <Source href="https://pmc.ncbi.nlm.nih.gov/articles/PMC8893218/">en genomgång av forskningen</Source>. Sluta därför hellre en halvtimme tidigare än att plugga in på natten.</> },
];

export const DAY_TIPS: Tip[] = [
  { head: "Bestäm ordningen hemma", text: <>Välj i förväg i vilken ordning du ska göra delarna och när du ska titta på klockan. Då slipper du fundera på det under provet. Under <a href="#tiden">Tiden</a> kan du jämföra tre sätt.</> },
  { head: "Ta med mat för hela dagen", text: "Provet håller på från morgonen till sen eftermiddag. Ta med lunch och något litet att äta på varje rast, helst sådant du brukar äta." },
  { head: "Prata inte om svaren på rasten", text: "Du kan inte ändra passet som är klart, och det är lätt att bli orolig av att andra har svarat något annat. Vila i stället inför nästa." },
];

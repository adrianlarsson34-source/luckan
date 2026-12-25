import { QUANT_SETS } from "../core/quant.ts";
import { fromExams, total } from "virtual:front";
import { number } from "./format.tsx";
import { CONTACT } from "./share.ts";
import { SYNC } from "./sync.ts";
import { CAN_CREATE } from "./views.ts";

/** What the site is, where everything on it comes from and what we don't know. */
export function About({ items }: { /** How many MEK questions there are. */ items: number }) {
  return (
    <section className="page about">
      <h1>Om Axiom</h1>
      <p className="lead">Axiom är en fri övningssida för högskoleprovet. Du övar på hela den verbala delen: svåra ord, läsförståelse på svenska och engelska, och MEK, där man fyller luckor i korta texter. Du övar också på hela den kvantitativa delen: XYZ, KVA, NOG och DTK, med en lösning till varje uppgift. Sidan har {QUANT_SETS * 40} matteuppgifter, {items} MEK-uppgifter, 75 texter att läsa och {number(total)} ord{CAN_CREATE && ", och kan skapa fler uppgifter"}.</p>
      <p>Ett axiom är något man utgår från utan att behöva bevisa det. Vårt är att utbildning inte ska vara en klassfråga. Därför är allt här gratis.</p>
      <h2>Texterna är nyskrivna</h2>
      <p>Alla MEK-uppgifter och alla texter med frågor är skrivna av AI i provets stil. Inga meningar kommer från tidningsartiklar eller gamla högskoleprov, eftersom de texterna kan vara skyddade av upphovsrätt. Exempelmeningarna, de flesta synonymerna och {number(total - fromExams)} av orden är också skrivna av AI. En del synonymer bygger på Folkets synonymlexikon Synlex, © Viggo Kann, KTH 2009, i bearbetad form (<a href="synlex.txt">licens</a>). Typsnitten och programdelarna som andra har gjort står i <a href="licenser.txt">listan över licenser</a>.</p>
      <h2>Matten</h2>
      <p>De {QUANT_SETS * 40} matteuppgifterna är också skrivna av AI. Varje svar är dessutom kontrollerat av ett datorprogram, och vi har jämfört uppgifterna med åtta riktiga provpass så att ingen är kopierad. Diagrammen och tabellerna i DTK bygger på riktig statistik från Statistiska centralbyrån (<a href="https://www.scb.se">SCB</a>), <a href="https://creativecommons.org/licenses/by/4.0/deed.sv">CC BY 4.0</a>. Källan står under varje. Kartorna är påhittade.</p>
      <h2>{number(fromExams)} ord har kommit på riktiga prov</h2>
      <p>De är märkta med vilket prov de kom på. Orden från 2006 och framåt har oftast kvar provets egna svarsalternativ. De äldre orden, från 54 prov mellan 1977 och 2005, har nya förklaringar och svarsalternativ skrivna av AI. Orden och provens alternativ kommer från tidigare högskoleprov (UHR, <a href="https://www.studera.nu/hogskoleprov/om/forbereda/tidigare/">studera.nu</a>), delvis via SweSAT Synonyms av Yvonne Adesam och Lars Borin, Språkbanken Text, Göteborgs universitet, <a href="https://creativecommons.org/licenses/by/4.0/deed.sv">CC BY 4.0</a>. Urvalet är bearbetat.</p>
      {CAN_CREATE && (
        <>
          <h2>Så kontrolleras nya uppgifter</h2>
          <p>Varje uppgift som skapas på sidan löses av ett separat AI-anrop som inte får se facit. Om svaret blir ett annat, eller om fler än ett förslag går att försvara, kastas uppgiften.</p>
        </>
      )}
      <h2>Det här vet vi inte</h2>
      <p>Uppgifterna är inte utprövade på provdeltagare. Nivåerna lätt, medel och svår är en bedömning, så de kan vara lättare eller svårare än de riktiga. Ser något ut att vara fel kan det alltså vara det.</p>
      <h2>Så funkar det</h2>
      <p>Hur orden väljs och hur repetitionen och poängen fungerar står under <a href="#sa-funkar">Så funkar Axiom</a>.</p>
      {SYNC ? (
        <>
          <h2>Dina uppgifter</h2>
          <p>Det du övar sparas i din webbläsare och på en server inom EU, så att du kan fortsätta där du var. Vi har ingen reklam, säljer inga uppgifter och behöver inte veta vem du är. I <a href="#integritet">integritetspolicyn</a> står allt som sparas, varför och hur länge. Du kan radera allt under <a href="#konto">Konto</a>. Här finns också <a href="#villkor">användarvillkoren</a>.</p>
        </>
      ) : (
        <>
          <h2>Dina svar stannar hos dig</h2>
          <p>Resultaten sparas bara i din webbläsare. Safari kan ta bort dem om du inte öppnar sidan på en vecka. Under <a href="#framsteg">Statistik</a> kan du spara en kopia.{CAN_CREATE && " När du skapar uppgifter skickas ämnet du skriver till en AI-tjänst."}</p>
        </>
      )}
      {SYNC && CAN_CREATE && <p>När du skapar uppgifter skickas ämnet du skriver till en AI-tjänst.</p>}
      <p>När du tävlar mot en kompis finns frågorna, resultaten och namnet du skrev i själva länken, så den som får länken kan se dem. {SYNC ? "Resultatet sparas också bland det du övar." : "Inget skickas till oss."}</p>
      <h2>Kontakt</h2>
      <p>Axiom är gjord av Adrian Larsson, som också ansvarar för dina uppgifter. Frågor, fel eller tips? Skriv till <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>
      <p>Axiom är ett fristående projekt utan koppling till UHR. Riktiga prov finns på <a href="https://www.studera.nu/hogskoleprov/om/forbereda/tidigare/">studera.nu</a>.</p>
    </section>
  );
}

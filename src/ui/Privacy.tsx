import type { ReactNode } from "react";
import { CONTACT } from "./share.ts";

const CHANGED = "23 december 2026";
const Mail = () => <a href={`mailto:${CONTACT}`}>{CONTACT}</a>;
const Kept = ({ title, children }: { title: string; children: ReactNode }) => <li><h3>{title}</h3>{children}</li>;

/**
 * What is saved about visitors. Everything here has to be true of worker/, src/core/sync.ts and src/ui/store.ts,
 * so change this text together with them.
 */
export function Privacy() {
  return (
    <section className="page about">
      <h1>Integritetspolicy</h1>
      <p className="lead">Här står vad Luckan sparar om dig, varför, hur länge och vad du kan bestämma själv.</p>
      <p>Adrian Larsson har gjort Luckan och är ansvarig för dina personuppgifter. Skriv till <Mail /> om du undrar något.</p>

      <h2>Kort sagt</h2>
      <ul className="plain-list">
        <li>Du behöver inte uppge vem du är. Välj gärna ett smeknamn.</li>
        <li>Det du övar sparas i din webbläsare och på en server, även om du inte har ett konto. Annars kan webbläsaren slänga det efter en vecka.</li>
        <li>Vi har ingen reklam och säljer inga uppgifter.</li>
        <li>Du kan radera allt själv under <a href="#installningar">Inställningar</a>.</li>
      </ul>

      <h2>Det här sparas</h2>
      <ul className="kept">
        <Kept title="Det du övar">
          <p>Dina svar, resultat, ord, mål och inställningar, och hur länge du övar varje dag. Det behövs för att du ska kunna fortsätta där du var. På servern börjar vi spara när du har gjort något på sidan som behöver sparas, inte när du bara tittar.</p>
          <p><b>Hur länge:</b> tills du raderar det, eller tills du inte har öppnat sidan på två år.</p>
          <p><b>Rättslig grund:</b> avtal om du har ett konto. Annars berättigat intresse: sidan fungerar inte som tänkt om den glömmer vad du har övat på.</p>
        </Kept>
        <Kept title="Ditt konto, om du skapar ett">
          <p>Användarnamnet du väljer och en omräknad form av lösenordet. Lösenordet räknas om redan i din webbläsare, så det du skriver skickas aldrig till oss och vi kan inte läsa det.</p>
          <p><b>Hur länge:</b> lika länge som det du övar.</p>
          <p><b>Rättslig grund:</b> avtal.</p>
        </Kept>
        <Kept title="Topplistan, om du väljer att vara med">
          <p>Namnet du skriver och hur länge du har övat i veckan. Alla som öppnar sidan kan se det.</p>
          <p><b>Hur länge:</b> tills du lämnar listan eller raderar allt. Tiden börjar om varje måndag. Tar vi bort ett olämpligt namn sparar vi själva namnet, så att ingen kan ta det igen.</p>
          <p><b>Rättslig grund:</b> ditt samtycke. Du tar tillbaka det genom att trycka på Lämna listan. Är du under 13 år behöver en vårdnadshavare säga ja först.</p>
        </Kept>
        <Kept title="Fel och tips som du skickar in">
          <p>Texten du skriver, vilken sida det gällde och när du skickade den. Vi sparar inte vem du är, så skriv inget personligt.</p>
          <p><b>Hur länge:</b> högst ett år.</p>
          <p><b>Rättslig grund:</b> berättigat intresse av att rätta fel och göra sidan bättre.</p>
        </Kept>
        <Kept title="Skydd mot missbruk">
          <p>Din IP-adress, alltså adressen till din uppkoppling, följer med när din webbläsare kontaktar en webbplats. Vi räknar om den till en kod för att kunna stoppa den som till exempel gissar lösenord. Koden finns bara i serverns arbetsminne, i högst ett dygn, och sparas aldrig. Cloudflare, som driver servern, använder också IP-adresser för att leverera och skydda sidan.</p>
          <p><b>Rättslig grund:</b> berättigat intresse av att hålla tjänsten säker.</p>
        </Kept>
        <Kept title="Antal besökare">
          <p>Vi räknar hur många webbläsare som har övat per dag, vecka och månad, och hur många av dem som har övat tidigare. Räkningen görs när det du övat sparas. Det som blir kvar är bara antal, som inte säger något om dig. Vi följer inte vad du gör på andra webbplatser.</p>
          <p><b>Rättslig grund:</b> berättigat intresse av att veta om sidan används.</p>
        </Kept>
      </ul>

      <h2>Kakor och lagring i webbläsaren</h2>
      <p>Vi använder en kaka. Den heter <b>__Host-luckan</b>, sätts av oss när du har något att spara och gör att servern hittar rätt framsteg. Den gäller i 400 dagar från ditt senaste besök. Vi sätter inga kakor från andra företag och har inga verktyg för reklam eller analys.</p>
      <p>I webbläsarens eget lagringsutrymme ligger det du övar, dina inställningar och en kopia av sidan så att den fungerar utan uppkoppling. Det ligger kvar tills du raderar det eller webbläsaren gör det. Några mindre saker, som tiden i en pågående omgång, försvinner när du stänger fliken.</p>
      <p>Allt detta finns för att sidan ska kunna spara det du gör. Därför finns det ingen kakruta att svara på.</p>

      <h2>Var uppgifterna finns</h2>
      <p>Det som sparas på servern lagras inom EU hos Cloudflare, som driver servern åt oss enligt ett <a href="https://www.cloudflare.com/cloudflare-customer-dpa/">avtal om personuppgifter</a>. Cloudflare är ett amerikanskt företag med servrar i hela världen, så tekniska uppgifter som IP-adresser kan behandlas utanför EU. För det gäller EU:s beslut om dataskydd mellan EU och USA (Data Privacy Framework) och EU:s standardavtal.</p>
      <p>Mejlar du oss hamnar mejlet hos Google, som driver vår e-post. Vi lämnar inte uppgifter till någon annan, om inte lagen kräver det.</p>
      <p>När du raderar något försvinner det direkt från tjänsten. Hos Cloudflare kan äldre versioner finnas kvar i säkerhetskopior i upp till 30 dagar.</p>

      <h2>När du tävlar mot en kompis</h2>
      <p>Frågorna, resultaten och namnet du skrev ligger i själva länken. Alla som får länken kan se dem. Ditt eget resultat sparas också bland det du övar.</p>

      <h2>Dina rättigheter</h2>
      <p>Du har rätt att få veta vad som är sparat om dig, få en kopia, få det rättat eller raderat, ta med dig uppgifter till en annan tjänst och be oss begränsa hur de används. Du kan invända mot det vi gör med stöd av berättigat intresse, och ta tillbaka ett samtycke när du vill.</p>
      <p>Radera kan du göra själv under <a href="#installningar">Inställningar</a>, även om du inte har skapat något konto. Skriv till <Mail /> om resten. Har du inget konto kan vi oftast inte se vilka uppgifter som är dina, eftersom vi inte vet vem du är.</p>
      <p>Är du inte nöjd kan du klaga hos <a href="https://www.imy.se/">Integritetsskyddsmyndigheten</a>.</p>
      <p>Senast ändrad {CHANGED}.</p>
    </section>
  );
}

/** What someone who uses the site can count on, and what is asked of them. */
export function Terms() {
  return (
    <section className="page about">
      <h1>Användarvillkor</h1>
      <p className="lead">Det här gäller när du använder Luckan.</p>
      <h2>Gratis och fristående</h2>
      <p>Luckan är en gratis övningssida som drivs av Adrian Larsson som privatperson. Den har ingen koppling till UHR, som ansvarar för högskoleprovet.</p>
      <h2>Innehållet kan ha fel</h2>
      <p>En stor del av uppgifterna, texterna och förklaringarna är skrivna av AI och har inte prövats på riktiga provdeltagare. Det kan finnas fel. Hittar du något, tryck på ”Hittat ett fel eller har ett tips?” under övningen.</p>
      <h2>Poängen är en uppskattning</h2>
      <p>Den normerade poängen räknas ut från våra egna uppgifter och är bara vägledande. Den säger inte säkert hur det går på det riktiga provet.</p>
      <h2>Vi kan inte lova att allt alltid finns kvar</h2>
      <p>Sidan kan ligga nere, ändras eller läggas ner, och det du har sparat kan försvinna. Vi gör vad vi kan för att det inte ska hända.</p>
      <h2>Ditt konto</h2>
      <p>Välj ett lösenord som du inte använder någon annanstans. Vi har inte din e-postadress och kan därför inte hjälpa dig in om du glömmer det.</p>
      <h2>Namn på topplistan och i tävlingar</h2>
      <p>Använd ett smeknamn. Namnet får inte vara kränkande, utge sig för att vara någon annan, avslöja någons uppgifter eller göra reklam. Vi tar bort namn som bryter mot det. Ser du ett sådant namn kan du anmäla det under listan.</p>
      <h2>Använd sidan schyst</h2>
      <p>Försök inte ta dig in i andras konton, fuska på topplistan eller belasta sidan så att andra inte kan använda den.</p>
      <h2>Vad vi ansvarar för</h2>
      <p>Eftersom tjänsten är gratis ansvarar vi inte för följder av fel i innehållet eller av avbrott. Det begränsar inte de rättigheter du har enligt lag.</p>
      <p>Hur vi hanterar dina uppgifter står i <a href="#integritet">integritetspolicyn</a>. Varifrån orden och texterna kommer står under <a href="#om">Om Luckan</a>. Frågor? Skriv till <Mail />.</p>
      <p>Senast ändrade {CHANGED}.</p>
    </section>
  );
}

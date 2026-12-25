# Axiom

En fri övningssida för högskoleprovet. Verbala delen: ord, läsförståelse på svenska (LÄS) och engelska (ELF) och meningskomplettering (MEK). Kvantitativa delen: XYZ, KVA, NOG och DTK, 200 uppgifter i fem hela pass (`src/data/kvant.json`). Besökaren övar i egen takt med en förklaring till varje svar, gör hela provpass på tid, repeterar ord med kort, tävlar mot en kompis genom en länk och ser sin nivå i normerad poäng. Med en API-nyckel kan AI skapa nya MEK-uppgifter.

**Prova sidan:** https://luckan.axiomenn.workers.dev/

![Tre skärmar på en telefon: startsidan, en besvarad MEK-uppgift och baksidan av ett ordkort](docs/luckan.png)

Byggd med TypeScript, React och Claude. Resultaten sparas i webbläsaren och, när sidan ligger på Cloudflare, även på en server. Konto behövs bara för att fortsätta på en annan enhet.

## Så skapas en uppgift

En språkmodell skriver gärna uppgifter där två svar går att försvara. Därför går varje uppgift genom tre steg (`src/core/pipeline.ts`):

1. **Skriv.** Claude skriver text, fyra svarsförslag, facit och förklaringar.
2. **Kontrollera formen.** Vanlig kod stoppar fel antal ord, dubbletter och svar som redan står i texten (`validate.ts`).
3. **Lös blint.** Ett nytt anrop får uppgiften med blandade svar och utan facit. Uppgiften kastas om svaret blir ett annat, om fler än ett förslag passar eller om språket brister.

## Idén bakom designen

Allt utgår från luckan. Orden är fysiska brickor: rätt ord sitter, fel ord faller. När man skrollar öppnar sig luckan och blir nästa del av sidan, och varje sidbyte öppnas på samma sätt.

- Brickorna faller och går att kasta med fysikmotorn Matter.js (`src/ui/pile.ts`), men de är vanliga knappar som fungerar med tangentbord och skärmläsare.
- Den som har bett sin enhet om mindre rörelse får en stillsam version.
- Typsnitten ligger på den egna adressen, så inga anrop går till andra tjänster.

## Ord och repetition

`src/data/words.json` hämtas för sig (`src/ui/words.tsx`), så att startsidan inte väntar på ordlistan. Den har 9 982 ord med en rätt och fyra felaktiga betydelser, som i delprovet ORD. Ord med fältet `exam` har kommit på ett riktigt prov. 991 av dem har provets egna alternativ, från UHR:s provhäften och SweSAT Synonyms 1.1 (Yvonne Adesam och Lars Borin, Språkbanken Text, CC BY 4.0, urvalet är bearbetat). Resten, mest ord från 54 prov 1977 till 2005, har egna alternativ. En del synonymer bygger på Folkets synonymlexikon Synlex, © Viggo Kann, KTH 2009, i bearbetad form, se `public/synlex.txt`. Repetitionen (`src/core/memory.ts`) bygger på FSRS genom paketet `ts-fsrs`: varje ord visas igen när chansen att minnas det har sjunkit till 90 procent.

Målet (`src/core/goal.ts`) är ett antal ord som besökaren väljer själv. Förslaget är alla ord för 2,0, eftersom den poängen bara tål några få fel, och sjunker sedan snabbt för lägre poäng. Det är vår uppskattning, eftersom det inte finns någon statistik som kopplar antal ord till poäng.

## Ordled och tips

`src/data/parts.json` har ordled med betydelse, ursprung och exempelord ur ordlistan. De visas på `#ordled` och bredvid svaret för de ord som består av dem (`src/core/parts.ts`). Under Tips finns råden (`src/ui/Advice.tsx`: `#uppgifter`, `#tiden`, `#plugga`). `#provguide` (`src/ui/Guide.tsx`) beskriver provet och provdagen enligt studera.nu. Datumen kommer från `src/core/exams.ts`.

`src/data/pairs.json` har ord som är lätta att blanda ihop, med en mening till varje ord. De övas på `#ordpar` (`src/ui/Pairs.tsx`).

`src/data/glosses.json` har svåra ord per text, som visas när alla frågor är besvarade (`src/ui/Glosses.tsx`). Svenska ord hämtar betydelsen ur `words.json`, och engelska ord har den betydelse de har i texten.

`src/data/english.json` har engelska ord för ELF, med svensk betydelse och en mening till varje. `apart` är par som aldrig får stå i samma fråga, eftersom båda betydelserna skulle kunna passa (`src/core/english.ts`, `#engelska`).

## Läsförståelse och hela provpass

`src/data/reading.json` har 75 texter med 225 frågor. Varje fråga har ett citat, `quote`, som markeras i texten när besökaren har svarat. `src/core/reading.ts` sätter ihop hela provpass med 10 ord, 10 LÄS, 10 MEK och 10 ELF, i provets ordning. Texterna hämtas först när någon öppnar dem, eftersom de är långa.

## MEK

`src/data/bank.json` har 459 uppgifter i 45 korta pass med provets fördelning av en, två och tre luckor. Nya uppgifter läggs sist och får egna pass (`BATCHES` i `src/core/exam.ts`), så att ett pass som någon har gjort behåller sina uppgifter.

## Normerad poäng

`src/core/scale.ts` räknar om andelen rätt med UHR:s tabell för verbala delen hösten 2026. Enskilda delprov har ingen egen tabell, så poängen visas som en uppskattning med ett spann. Byt tabellen när ett nytt prov har normerats.

## Texter och upphovsrätt

Alla texter är nyskrivna. Meningarna i riktiga MEK-uppgifter är hämtade ur publicerade texter som provet använder med tillstånd, och tidningar förbehåller sig ofta rätten till textutvinning. Därför används varken gamla uppgifter eller artiklar.

Varifrån allt innehåll kommer och vilka villkor som gäller står i [KALLOR.md](KALLOR.md).

## Så sparas framstegen

Webbläsare kan kasta det en sida har sparat, Safari redan efter en vecka. Därför får den som börjar öva en egen låda på servern (`worker/`), och en kaka som servern sätter är nyckeln till den. Sådana kakor omfattas inte av Safaris veckogräns.

- `src/ui/sync.ts` skickar bara det som har ändrats. Har man övat på två ställen samtidigt slås resultaten ihop (`src/core/sync.ts`), så att inget försvinner.
- Lösenordet räknas om i webbläsaren innan det skickas, och servern sparar bara ett fingeravtryck av det.
- Allt ligger inom EU och raderas efter två år utan besök, fel och tips efter ett år. Besökaren kan radera allt själv.
- Den som byter lösenord loggar ut sina andra enheter. För många försök från samma adress stoppas i en kvart (`MOST` i `worker/index.ts`).
- `src/ui/Privacy.tsx` är integritetspolicyn och användarvillkoren. Ändras det som sparas måste texten ändras samtidigt.
- Når sidan inte servern fungerar den ändå och skickar det som väntar senare.
- `/antal` visar hur många webbläsare som har använts för att öva, utan att veta vilka. `/inkorg` visar fel och tips. Båda kräver lösenordet `INBOX_PASSWORD`, som bara finns i Cloudflare.

`npm run dev:server` kör allt på den egna datorn. På Cloudflare: byggkommando `npm run build:server` (kör testerna först, så att en trasig version inte publiceras), publiceringskommando `npx wrangler deploy`. Utan `VITE_SYNC` byggs sidan som förut, utan server.

## Kom igång

    npm install
    npm run dev      # övningssidan, utan generator
    npm test
    npm run build

## Så är koden ordnad

- `src/core/` är reglerna, utan något som syns: repetition, poäng, provpass, dagar i rad och sammanslagning av framsteg. Det mesta av testerna i `tests/` gäller den.
- `src/ui/` är det som syns. `App.tsx` väljer sida efter adressen, `views.ts` är listan över alla sidor, `route.ts` sköter sidbytena och `Frame.tsx` är menyn och sidfoten.
- `src/ui/store.ts` sparar nästan allt i webbläsaren. Ett namn som börjar med `luckan.` får aldrig ändras, då försvinner besökarnas framsteg.
- `src/ui/Player.tsx` visar uppgifter från alla delar en i taget, `Mek.tsx` är MEK på egen hand, och `format.tsx`, `motion.ts` och `download.ts` är småsaker som flera sidor delar.
- `src/data/` är innehållet, `worker/` servern och `api/` med `scripts/` generatorn.

`npm run build:server` kör testerna, kontrollerar typerna och bygger. Går det igenom är koden hel.

## Generatorn

Generatorn behöver en API-nyckel från Claude Console, och varje anrop kostar pengar. Nyckeln läses bara på servern.

- **På webben:** lägg upp projektet på Vercel, spara `ANTHROPIC_API_KEY` och `VITE_GENERATOR_API=1` som miljövariabler. `api/generate.ts` tar då emot anropen. Sätt en utgiftsgräns i Claude Console innan sidan blir offentlig, eftersom spärren i koden bara gäller per serverinstans.
- **I terminalen:** `npm run generate -- "Medeltidens handel" 5 2 mixed` skriver förslag till `generated/`. Läs igenom dem och flytta de bra till `src/data/bank.json`.

Utan nyckel fungerar allt annat. Sidan kan då ligga gratis på GitHub Pages med `.github/workflows/deploy.yml`.

## Begränsningar

Uppgifterna är inte utprövade på provdeltagare. Svårighetsgraden är en bedömning, så den normerade poängen är ungefärlig. Projektet har ingen koppling till UHR.

## Lämna tips på sidan

Öppna sidan med `#tips` sist i adressen. Då visas en bubbla på den enheten (`src/ui/Tips.tsx`): peka på något, skriv, och kopiera alla tips på en gång. Inget skickas, och andra besökare laddar aldrig koden.

## Ta bort ett ord

Ge ordet `"retired": true` i `src/data/words.json` i stället för att stryka raden. Då övas det inte längre och försvinner ur besökarnas repetitioner, men gamla tävlingslänkar fungerar fortfarande.

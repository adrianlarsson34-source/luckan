# Luckan

En fri övningssida för MEK (meningskomplettering) på högskoleprovet. Besökaren fyller luckor i korta texter, får en förklaring till varje svarsförslag, gör provpass på tid, löser Dagens lucka, övar på ordkort och kan låta AI skapa nya uppgifter.

Byggd med TypeScript, React och Claude. Inget konto, ingen databas: resultaten sparas i besökarens webbläsare.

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

`src/data/words.json` har 2 469 ord med en rätt och fyra felaktiga betydelser, som i delprovet ORD. Ord med fältet `exam` har kommit på ett riktigt prov. 991 av dem har provets egna alternativ, från UHR:s provhäften och SweSAT Synonyms 1.1 (Yvonne Adesam och Lars Borin, Språkbanken Text, CC BY 4.0, urvalet är bearbetat). Repetitionen (`src/core/memory.ts`) bygger på FSRS genom paketet `ts-fsrs`: varje ord visas igen när chansen att minnas det har sjunkit till 90 procent.

## Normerad poäng

`src/core/scale.ts` räknar om andelen rätt med UHR:s tabell för verbala delen hösten 2026. Enskilda delprov har ingen egen tabell, så poängen visas som en uppskattning med ett spann. Byt tabellen när ett nytt prov har normerats.

## Texter och upphovsrätt

Alla texter är nyskrivna. Meningarna i riktiga MEK-uppgifter är hämtade ur publicerade texter som provet använder med tillstånd, och tidningar förbehåller sig ofta rätten till textutvinning. Därför används varken gamla uppgifter eller artiklar.

## Kom igång

    npm install
    npm run dev      # övningssidan, utan generator
    npm test
    npm run build

## Generatorn

Generatorn behöver en API-nyckel från Claude Console, och varje anrop kostar pengar. Nyckeln läses bara på servern.

- **På webben:** lägg upp projektet på Vercel, spara `ANTHROPIC_API_KEY` och `VITE_GENERATOR_API=1` som miljövariabler. `api/generate.ts` tar då emot anropen. Sätt en utgiftsgräns i Claude Console innan sidan blir offentlig, eftersom spärren i koden bara gäller per serverinstans.
- **I terminalen:** `npm run generate -- "Medeltidens handel" 5 2 mixed` skriver förslag till `generated/`. Läs igenom dem och flytta de bra till `src/data/bank.json`.

Utan nyckel fungerar allt annat. Sidan kan då ligga gratis på GitHub Pages med `.github/workflows/deploy.yml`.

## Begränsningar

Uppgifterna är inte utprövade på provdeltagare. Svårighetsgraden är en bedömning, så den normerade poängen är ungefärlig. Projektet har ingen koppling till UHR.

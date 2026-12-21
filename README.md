# Luckan

En fri övningssida för MEK (meningskomplettering) på högskoleprovet. Besökaren fyller luckor i korta texter, får en förklaring till varje svarsförslag, gör provpass på tid och kan låta AI skapa nya uppgifter.

Byggd med TypeScript, React och Claude. Inget konto, ingen databas: resultaten sparas i besökarens webbläsare.

## Så skapas en uppgift

En språkmodell skriver gärna uppgifter där två svar går att försvara. Därför går varje uppgift genom tre steg (`src/core/pipeline.ts`):

1. **Skriv.** Claude skriver text, fyra svarsförslag, facit och förklaringar.
2. **Kontrollera formen.** Vanlig kod stoppar fel antal ord, dubbletter och svar som redan står i texten (`validate.ts`).
3. **Lös blint.** Ett nytt anrop får uppgiften med blandade svar och utan facit. Uppgiften kastas om svaret blir ett annat, om fler än ett förslag passar eller om språket brister.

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

Uppgifterna är inte utprövade på provdeltagare. Svårighetsgraden är en bedömning, och resultatet går inte att räkna om till poäng på högskoleprovet. Projektet har ingen koppling till UHR.

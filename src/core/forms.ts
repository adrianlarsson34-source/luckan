import type { Word } from "./words.ts";

/** Endings of Swedish verbs, nouns and adjectives, with what the form in a dictionary can have in their place. */
const ENDINGS: readonly (readonly [endings: string, instead: string])[] = [
  // förädlar, förädlade, förädlats, förädlande
  ["r ade at ats as ades ad ande andes", "a"],
  ["ades as ats andes", "as"],
  // bestrider, byggde, köpte, köptes, byggt, skrivit
  ["er e de t d te des tes ts it its s ende endes", "a"],
  ["tes des ts its s", "as"],
  // sytt, sydde
  ["dde tt dd ddes tts r s", ""],
  // förstrött, förströdda
  ["tt dda", "dd"],
  // öppnad, öppnat, öppnade, and uppriven, upprivet, upprivna
  ["at ade", "ad"],
  ["et na ne", "en"],
  ["t da de", "d"],
  // dovt, dova, omildare, omildast
  ["t a e s are ast aste re st sta", ""],
  // etiketten, etiketter, etiketterna
  ["en n et ar er or arna erna orna na ens ns ets ars ers arnas ernas nas", ""],
  ["n or orna ns ors ornas", "a"],
  ["ar arna er erna en ens arnas ernas", "e"],
  // museet, museer
  ["et er erna", "um"],
];

/** Forms of verbs that change their vowel. They also hold after a prefix: förbisåg, vederlade, åtog. */
const STRONG = `
  bad bett be|bar burit bära|bet bitit bita|bjöd bjudit bjuda|band bundit binda|blev blivit bli|brast brustit brista|bröt brutit bryta|dog dött dö|drog dragit dra|drack druckit dricka|drev drivit driva
  fanns funnits finnas|fann funnit finna|fick fått få|flög flugit flyga|flöt flutit flyta|frös frusit frysa|föll fallit falla|gav gett givit ge|gav givit giva|gick gått gå|grep gripit gripa|gret gråtit gråta|göt gjutit gjuta|gjorde gjort göra
  hade haft ha|hann hunnit hinna|hette hetat heta|höll hållit hålla|högg huggit hugga|knöt knutit knyta|kom kommit komma|kröp krupit krypa|kunde kunnat kunna|lade lagt lägga|led lidit lida|ljög ljugit ljuga|log lett le|lät låtit låta|låg legat ligga|njöt njutit njuta
  red ridit rida|rann runnit rinna|rev rivit riva|sade sagt säga|satt suttit sitta|satte satt sätta|sålde sålt sälja|sköt skjutit skjuta|skar skurit skära|sken skinit skina|skrek skrikit skrika|skrev skrivit skriva|slet slitit slita|slog slagit slå|slöt slutit sluta|slapp sluppit slippa|smet smitit smita|smög smugit smyga
  sprack spruckit spricka|spred spridit sprida|sprang sprungit springa|stack stuckit sticka|steg stigit stiga|stod stått stå|stal stulit stjäla|stred stridit strida|strök strukit stryka|svalt svultit svälta|svek svikit svika|svor svurit svära|såg sett se|sög sugit suga|sjönk sjunkit sjunka|sjöng sjungit sjunga
  tog tagit ta|tog tagit taga|teg tigit tiga|vann vunnit vinna|vek vikit vika|vred vridit vrida|visste vetat veta|valde valt välja|drev drivit driva|dolde dolt dölja|glädde glatt glädja|smorde smort smörja|sporde sport spörja|tedde tett te|åt ätit äta|for farit fara|gol galit gala|grävde grävt gräva
`.split(/[|\n]/).map((row) => row.trim().split(" ")).filter((row) => row.length > 1).flatMap((row) => row.slice(0, -1).map((form) => [form, row.at(-1)!] as const));

/** The shortest beginning that is left of a word, so that short words are not taken for each other. */
const SHORTEST = 3;

/** What a word may be listed as in a dictionary. Most of these are not words, so they have to be looked up. */
export function baseForms(form: string): Set<string> {
  const found = new Set([form]);
  // härrör and far have no ending of their own.
  if (form.endsWith("r") && form.length > SHORTEST) found.add(form + "a");
  const add = (stem: string, instead: string) => {
    found.add(stem + instead);
    // uttömt comes from uttömma.
    if (instead === "a" && /[^mn][mn]$/.test(stem)) found.add(stem + stem.at(-1) + instead);
    // dimman and dimmor keep their m, but stammar comes from stam.
    if (!instead && /([mn])\1$/.test(stem)) found.add(stem.slice(0, -1));
    // enträgna comes from enträgen, and fåglar from fågel.
    if (!instead) found.add(stem.replace(/([^aeiouyåäö])([lnr])$/, "$1e$2"));
  };
  for (const [endings, instead] of ENDINGS) {
    for (const ending of endings.split(" ")) {
      const stem = form.slice(0, -ending.length);
      if (form.endsWith(ending) && stem.length >= SHORTEST) add(stem, instead);
    }
  }
  // The passive ends with s: tillskrevs.
  for (const [active, passive] of [[form, ""], [form.replace(/s$/, ""), "s"]] as const) {
    for (const [strong, base] of STRONG) {
      if (!active.endsWith(strong)) continue;
      const start = active.slice(0, -strong.length);
      // One letter is not a prefix, except in åtog.
      if (start.length === 1 && start !== "å") continue;
      found.add(start + base);
      if (passive) found.add(start + base + passive);
    }
  }
  return found;
}

const partsOf = (text: string) => text.toLocaleLowerCase("sv").split(/[^\p{L}\d-]+/u).filter(Boolean);

/** Finds words from any form of them. An expression is found by its first word, or by several of its words in order. */
export function finder(words: readonly Pick<Word, "word">[]) {
  const all = words.map(({ word }) => ({ word, parts: partsOf(word) }));
  return (query: string): Set<string> => {
    const wanted = partsOf(query).map(baseForms);
    if (!wanted.length) return new Set();
    if (wanted.length === 1) return new Set(all.filter(({ parts }) => wanted[0]!.has(parts[0]!)).map(({ word }) => word));
    return new Set(all.filter(({ parts }) => {
      let at = 0;
      return wanted.every((forms) => {
        while (at < parts.length && !forms.has(parts[at]!)) at++;
        return at++ < parts.length;
      });
    }).map(({ word }) => word));
  };
}

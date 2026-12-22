import { GAP, type GapCount, type Level, type MekItem } from "./types.ts";

export type Validation = { ok: true; item: MekItem } | { ok: false; reason: string };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const cleanText = (value: unknown) =>
  typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";

const normalise = (value: string) => value.toLocaleLowerCase("sv");

function containsWord(text: string, word: string): boolean {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^\\p{L}])${escaped}($|[^\\p{L}])`, "iu").test(text);
}

/** Checks everything about a draft that can be checked without understanding Swedish. */
export function validateDraft(
  draft: unknown,
  meta: { id: string; topic: string; level: Level; gaps?: GapCount; source?: MekItem["source"] },
): Validation {
  const fail = (reason: string): Validation => ({ ok: false, reason });
  if (!isRecord(draft)) return fail("Utkastet gick inte att läsa.");

  const text = cleanText(draft.text).replace(/_{2,}/g, GAP);
  if (text.length < 60 || text.length > 700) return fail("Texten är för kort eller för lång.");

  const gaps = text.split(GAP).length - 1;
  if (gaps < 1 || gaps > 3) return fail("Texten måste ha en, två eller tre luckor.");
  if (meta.gaps && gaps !== meta.gaps) return fail("Texten har fel antal luckor.");

  if (!Array.isArray(draft.options) || draft.options.length !== 4) {
    return fail("Det måste finnas fyra svarsförslag.");
  }
  const options: MekItem["options"] = [];
  for (const raw of draft.options) {
    if (!isRecord(raw) || !Array.isArray(raw.words)) return fail("Ett svarsförslag gick inte att läsa.");
    const words = raw.words.map(cleanText);
    const why = cleanText(raw.why);
    if (words.length !== gaps || words.some((word) => !word)) {
      return fail("Ett svarsförslag har inte ett ord för varje lucka.");
    }
    if (words.some((word) => word.length > 40)) return fail("Ett svarsförslag är för långt.");
    if (why.length < 10) return fail("En förklaring saknas.");
    options.push({ words, why });
  }

  const answer = draft.answer;
  if (typeof answer !== "number" || !Number.isInteger(answer) || answer < 0 || answer > 3) {
    return fail("Facit saknas.");
  }
  if (new Set(options.map((option) => normalise(option.words.join("|")))).size !== 4) {
    return fail("Två svarsförslag är likadana.");
  }
  // A repeated word gives away which gap to look at.
  if (options[0]!.words.some((_, gap) => new Set(options.map(({ words }) => normalise(words[gap]!))).size !== 4)) {
    return fail("Samma ord står i två svarsförslag.");
  }
  const key = options[answer]!;
  if (key.words.some((word) => word.length > 4 && containsWord(text, word))) {
    return fail("Rätt svar står redan i texten.");
  }

  const glossary = (Array.isArray(draft.glossary) ? draft.glossary : [])
    .filter(isRecord)
    .map((entry) => ({ word: cleanText(entry.word), meaning: cleanText(entry.meaning) }))
    .filter((entry) => entry.word && entry.meaning)
    .slice(0, 5);

  return {
    ok: true,
    item: {
      id: meta.id,
      topic: meta.topic,
      level: meta.level,
      text,
      options,
      answer,
      glossary,
      source: meta.source ?? "generated",
    },
  };
}

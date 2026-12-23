import raw from "../data/parts.json";

/** A part that many words share, such as retro- or -logi. */
export interface WordPart {
  kind: "start" | "rot" | "slut";
  /** How it is written, with a hyphen where the rest of the word goes. Variants are separated by commas. */
  part: string;
  meaning: string;
  origin: string;
  /** Words in the word list that contain it. */
  words: string[];
  /** More words in the list that are built of it. They are shown on the cards but not on the page about word parts. */
  more?: string[];
  /** Well-known words that are not in the list. */
  known?: { word: string; meaning: string }[];
  note?: string;
}

export const PARTS = raw as WordPart[];

const byWord = new Map<string, WordPart[]>();
// Endings say more about grammar than about what the word means, so they are left out.
for (const part of PARTS) if (part.kind !== "slut") for (const word of [...part.words, ...(part.more ?? [])]) byWord.set(word, [...(byWord.get(word) ?? []), part]);

/** The variant of the part that is used in a word: im- in implicera. */
export const variantIn = ({ part }: WordPart, word: string) =>
  part.split(", ").filter((name) => word.includes(name.replaceAll("-", ""))).sort((a, b) => b.length - a.length)[0] ?? part;

/** Where in a word the part stands. */
const place = (part: WordPart, word: string) => word.indexOf(variantIn(part, word).replaceAll("-", ""));

/** The parts a word is known to be made of, in the order they stand in it. Empty for most words. */
export const partsOf = (word: string): readonly WordPart[] => (byWord.get(word) ?? []).toSorted((a, b) => place(a, word) - place(b, word));

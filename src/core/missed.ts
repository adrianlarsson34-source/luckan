import type { MekItem } from "./types.ts";

type Answers = Record<string, { wrong: number; last: boolean }>;

/** The missed MEK question that a word comes from. One that is still wrong goes before one that has been put right. */
export function missedWith(word: string, items: readonly MekItem[], answers: Answers): MekItem | undefined {
  const found = items.filter(({ id, glossary }) => answers[id]?.wrong && glossary.some((entry) => entry.word === word));
  return found.find(({ id }) => !answers[id]!.last) ?? found[0];
}

/**
 * The option where the word stands, in any form that begins alike. The right answer if there is none, since the
 * word is then in the text itself or bent beyond recognition.
 */
export function optionWith(word: string, { options, answer }: MekItem): number {
  const stem = word.toLowerCase().slice(0, Math.max(4, word.length - 3));
  const at = options.findIndex(({ words }) => words.join(" ").toLowerCase().split(/\s+/).some((other) => other.startsWith(stem)) || words.join(" ").toLowerCase().includes(word.toLowerCase()));
  return at < 0 ? answer : at;
}

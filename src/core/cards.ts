import { shuffle, type Random } from "./random.ts";
import type { MekItem } from "./types.ts";

export interface Card {
  word: string;
  meaning: string;
}

/** Where a word is in the repetition: a higher box means a longer wait. */
export interface CardState {
  box: number;
  due: number;
}
export type Deck = Record<string, CardState>;

const DAY = 24 * 60 * 60 * 1000;
export const WAIT_DAYS = [0, 1, 3, 7, 21] as const;
export const KNOWN_BOX = 3;

export function allCards(items: readonly MekItem[]): Card[] {
  const cards = new Map<string, Card>();
  for (const { glossary } of items) {
    for (const { word, meaning } of glossary) if (!cards.has(word)) cards.set(word, { word, meaning });
  }
  return [...cards.values()];
}

/** A known word moves up one box. A missed word starts over. */
export function review(deck: Deck, word: string, known: boolean, now: number): Deck {
  const box = known ? Math.min((deck[word]?.box ?? 0) + 1, WAIT_DAYS.length - 1) : 0;
  return { ...deck, [word]: { box, due: now + WAIT_DAYS[box]! * DAY } };
}

/** Words that are due come first, then new ones. Words still waiting are left out. */
export function pickCards(cards: readonly Card[], deck: Deck, now: number, count: number, random: Random = Math.random): Card[] {
  const mixed = shuffle(cards, random);
  const due = mixed.filter(({ word }) => deck[word] && deck[word].due <= now);
  const fresh = mixed.filter(({ word }) => !deck[word]);
  return [...due, ...fresh].slice(0, count);
}

export const knownCount = (deck: Deck) => Object.values(deck).filter(({ box }) => box >= KNOWN_BOX).length;

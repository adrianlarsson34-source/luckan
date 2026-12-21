import { describe, expect, it } from "vitest";
import { allCards, knownCount, pickCards, review, type Deck } from "../src/core/cards.ts";
import { dailyItem, dayNumber, streak } from "../src/core/daily.ts";
import { seeded } from "../src/core/random.ts";
import type { MekItem } from "../src/core/types.ts";
import rawBank from "../src/data/bank.json";

const bank = rawBank as MekItem[];
const DAY = 24 * 60 * 60 * 1000;

describe("daily question", () => {
  it("counts days from the first one, whatever the time of day", () => {
    expect(dayNumber(new Date(2026, 11, 21, 0, 1))).toBe(1);
    expect(dayNumber(new Date(2026, 11, 21, 23, 59))).toBe(1);
    expect(dayNumber(new Date(2027, 0, 1, 12))).toBe(12);
  });

  it("uses every question once before any comes back", () => {
    for (const start of [1, bank.length + 1]) {
      const ids = bank.map((_, i) => dailyItem(bank, start + i).id);
      expect(new Set(ids).size).toBe(bank.length);
    }
    expect(dailyItem(bank, 5)).toBe(dailyItem(bank, 5));
  });

  it("still works if the visitor's clock is before the first day", () => {
    expect(dailyItem(bank, -40)).toBeDefined();
  });

  it("counts the streak and keeps it until the day is over", () => {
    expect(streak({}, 9)).toBe(0);
    expect(streak({ 7: 0, 8: 1 }, 9)).toBe(2);
    expect(streak({ 7: 0, 8: 1, 9: 2 }, 9)).toBe(3);
    expect(streak({ 6: 0, 7: 0 }, 9)).toBe(0);
  });
});

describe("word cards", () => {
  const cards = allCards(bank);

  it("has one card per word", () => {
    expect(cards.length).toBeGreaterThan(100);
    expect(new Set(cards.map((card) => card.word)).size).toBe(cards.length);
  });

  it("waits longer each time a word is known and starts over when it is missed", () => {
    let deck: Deck = {};
    const waits = [1, 2, 3, 4, 5].map(() => {
      deck = review(deck, "koncis", true, 0);
      return deck.koncis!.due / DAY;
    });
    expect(waits).toEqual([1, 3, 7, 21, 21]);
    expect(knownCount(deck)).toBe(1);
    deck = review(deck, "koncis", false, 0);
    expect(deck.koncis).toEqual({ box: 0, due: 0 });
  });

  it("shows due words first and leaves out words that are waiting", () => {
    const [a, b] = [cards[0]!.word, cards[1]!.word];
    const deck: Deck = { [a]: { box: 1, due: 5 }, [b]: { box: 2, due: 50 } };
    const picked = pickCards(cards, deck, 10, 10, seeded(1)).map((card) => card.word);
    expect(picked[0]).toBe(a);
    expect(picked).toHaveLength(10);
    expect(pickCards(cards, deck, 10, 999).map((card) => card.word)).not.toContain(b);
  });
});

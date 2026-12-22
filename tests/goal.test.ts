import { describe, expect, it } from "vitest";
import { Rating, review, type Deck, type Grade } from "../src/core/memory.ts";
import { LEVELS, wordsFor } from "../src/core/goal.ts";

describe("goal", () => {
  it("suggests more words for a higher score", () => {
    const advice = LEVELS.map((level) => wordsFor(level, 10_000));
    expect(advice).toEqual([900, 1050, 1200, 1350, 1400]);
  });
  it("never suggests more words than there are", () => {
    expect(wordsFor(2, 533)).toBe(533);
  });
});

describe("the examples on the about page", () => {
  const days = (grades: Grade[]) => {
    let deck: Deck = {};
    let now = Date.UTC(2027, 0, 4, 12);
    return grades.map((grade) => {
      deck = review(deck, "ord", grade, now);
      const wait = deck.ord!.due - now;
      now += wait;
      return Math.round(wait / 86_400_000);
    });
  };
  const { Again, Good } = Rating;
  it("follow the schedule", () => {
    expect(days([Good, Good, Good, Good])).toEqual([0, 2, 11, 46]);
    expect(days([Again, Good, Good, Again, Good, Good, Good, Good]).slice(4)).toEqual([1, 2, 3, 6]);
  });
});

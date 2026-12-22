import { describe, expect, it } from "vitest";
import { Rating, review, type Deck, type Grade } from "../src/core/memory.ts";
import { wordsFor } from "../src/core/goal.ts";

describe("goal", () => {
  const levels = Array.from({ length: 16 }, (_, i) => (i + 5) / 10);
  it("takes every word for the top score, however long the list is", () => {
    for (const available of [533, 2469, 10_000]) expect(wordsFor(2, available)).toBe(available);
  });
  it("rises all the way, and fastest near the top", () => {
    const advice = levels.map((level) => wordsFor(level, 10_000));
    const steps = advice.slice(1).map((words, i) => words - advice[i]!);
    expect(Math.min(...steps)).toBeGreaterThan(0);
    expect(steps.at(-1)).toBeGreaterThan(3 * steps[0]!);
    expect([1, 1.5, 1.8, 1.9].map((level) => wordsFor(level, 2469))).toEqual([450, 1200, 1900, 2150]);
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
    // After a miss: an hour, a day, and then longer and longer.
    expect(days([Again, Good, Good, Again, Good, Good, Good, Good]).slice(4)).toEqual([0, 1, 2, 3]);
  });
});

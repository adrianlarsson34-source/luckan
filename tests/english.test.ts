import { describe, expect, it } from "vitest";
import { APART, canMeet, ENGLISH, englishRound } from "../src/core/english.ts";
import { seeded } from "../src/core/random.ts";

describe("English words", () => {
  it("have the word marked once and a meaning of their own", () => {
    expect(new Set(ENGLISH.map(({ word }) => word)).size).toBe(ENGLISH.length);
    for (const { word, example, meaning } of ENGLISH) {
      expect(example.split("*"), word).toHaveLength(3);
      expect(meaning.length, word).toBeGreaterThan(2);
    }
    const names = new Set(ENGLISH.map(({ word }) => word));
    for (const pair of APART) for (const word of pair) expect(names.has(word), word).toBe(true);
  });

  it("have four different options where only one fits", () => {
    for (const word of ENGLISH) expect(ENGLISH.filter((other) => canMeet(word, other)).length, word.word).toBeGreaterThan(5);
    for (let seed = 1; seed < 40; seed++) {
      for (const { word, options } of englishRound({}, 10, seeded(seed))) {
        expect(new Set(options).size).toBe(4);
        expect(options.filter((option) => option === word.meaning)).toHaveLength(1);
        for (const option of options) if (option !== word.meaning) expect(ENGLISH.some((other) => other.meaning === option && canMeet(word, other)), `${word.word}: ${option}`).toBe(true);
      }
    }
  });

  it("come back when they were missed, among new ones", () => {
    const results = Object.fromEntries(ENGLISH.slice(0, 20).map(({ word }, i) => [word, { first: false, last: i > 5 }]));
    const round = englishRound(results, 10, seeded(3)).map(({ word }) => word.word);
    expect(new Set(round).size).toBe(10);
    expect(round.filter((word) => results[word]?.last === false)).toHaveLength(4);
    expect(round.filter((word) => !results[word])).toHaveLength(6);
  });
});

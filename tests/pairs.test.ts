import { expect, it } from "vitest";
import pairs from "../src/data/pairs.json";

it("has two different words in every pair, each marked once in its own sentence", () => {
  for (const pair of pairs) {
    expect(pair).toHaveLength(2);
    expect(pair[0]!.word).not.toBe(pair[1]!.word);
    for (const { word, meaning, example } of pair) {
      expect(meaning, word).not.toBe("");
      expect(example.split("*"), word).toHaveLength(3);
      expect(example.split("*")[1]!.toLowerCase().slice(0, 4), word).toBe(word.slice(0, 4));
    }
  }
  const all = pairs.flat().map(({ word }) => word);
  expect(new Set(all).size).toBe(all.length);
});

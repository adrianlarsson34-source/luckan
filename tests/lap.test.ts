import { describe, expect, it } from "vitest";
import { missedWith, optionWith } from "../src/core/missed.ts";
import { afterAnswer, lapName } from "../src/core/queue.ts";
import type { MekItem } from "../src/core/types.ts";
import rawBank from "../src/data/bank.json";

const bank = rawBank as MekItem[];

describe("a lap of word cards", () => {
  const queue = ["a", "b", "c", "d", "e"];
  it("keeps a word that comes back within the lap", () => {
    expect(afterAnswer(queue, ["a", "b", "c"], 3)).toEqual(["b", "c", "a", "d", "e"]);
    expect(afterAnswer(queue, queue, 3)).toEqual(["b", "c", "d", "a", "e"]);
  });
  it("lets a finished word go", () => {
    expect(afterAnswer(queue, ["a"], null)).toEqual(["b", "c", "d", "e"]);
    expect(afterAnswer(["a"], ["a"], 7)).toEqual(["a"]);
  });
  it("never promises more words than there are", () => {
    expect([lapName(2), lapName(5), lapName(32)]).toEqual(["Repetera 2 ord", "Repetera 5 ord", "Börja med 5\u00a0ord"]);
  });
});

describe("the sentence a missed word comes from", () => {
  const item = bank[0]!;
  const word = item.glossary[0]!.word;
  it("is found only for a question that has been missed", () => {
    expect(missedWith(word, bank, {})).toBeUndefined();
    expect(missedWith(word, bank, { [item.id]: { wrong: 0, last: true } })).toBeUndefined();
    expect(missedWith(word, bank, { [item.id]: { wrong: 1, last: true } })).toBe(item);
    expect(missedWith("finns inte", bank, { [item.id]: { wrong: 1, last: false } })).toBeUndefined();
  });
  it("shows the option where the word stands", () => {
    expect(item.options[optionWith("förtiga", item)]!.words).toEqual(["förteg"]);
    expect(optionWith("något helt annat", item)).toBe(item.answer);
  });
});

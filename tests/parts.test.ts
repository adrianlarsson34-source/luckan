import { describe, expect, it } from "vitest";
import { PARTS, partsOf, variantIn } from "../src/core/parts.ts";
import type { Word } from "../src/core/words.ts";
import raw from "../src/data/words.json";

const active = new Set((raw as Word[]).filter(({ retired }) => !retired).map(({ word }) => word));

describe("word parts", () => {
  it("only uses words that are practised, and gives every part at least one", () => {
    for (const { part, words, known, more = [] } of PARTS) {
      expect(words.length + (known?.length ?? 0), part).toBeGreaterThan(0);
      expect([...words, ...more].filter((word) => !active.has(word)), part).toEqual([]);
      expect(new Set([...words, ...more]).size, part).toBe(words.length + more.length);
    }
  });

  it("has every part once per meaning", () => {
    expect(new Set(PARTS.map(({ part, meaning }) => part + meaning)).size).toBe(PARTS.length);
  });

  it("lists the parts of a word in the order they stand in it", () => {
    expect(partsOf("patologi").map(({ meaning }) => meaning)).toEqual(["känsla, lidande", "ord, tal, lära"]);
    expect(partsOf("introvert").map(({ meaning }) => meaning)).toEqual(["inåt, inuti", "vända"]);
    expect(partsOf("polis")).toEqual([]);
  });

  it("finds every part written in the words it is said to be in", () => {
    for (const part of PARTS) for (const word of [...part.words, ...(part.more ?? [])]) {
      expect(part.part.split(", ").some((name) => word.includes(name.replaceAll("-", ""))), `${part.part} ${word}`).toBe(true);
    }
    expect(partsOf("attrahera").map((part) => variantIn(part, "attrahera"))).toEqual(["at-", "trah"]);
  });
});

import { describe, expect, it } from "vitest";
import { answersOf, cleanName, itemCode, join, newKey, points, questionsOf, ranking, readChallenge, writeChallenge, type Player } from "../src/core/challenge.ts";
import { EXAM_PATTERN, gapCount } from "../src/core/exam.ts";
import { seeded } from "../src/core/random.ts";
import type { MekItem } from "../src/core/types.ts";
import type { Word } from "../src/core/words.ts";
import rawBank from "../src/data/bank.json";
import rawWords from "../src/data/words.json";

const bank = rawBank as MekItem[];
const words: Word[] = rawWords;
const player = (name: string, right: number, seconds: number): Player => ({ name, seconds, right: Array.from({ length: 20 }, (_, i) => i < right) });
const key = newKey(words, bank, () => false, seeded(1));

describe("challenge", () => {
  it("still opens with words that were taken out of practice, but never asks for them anew", () => {
    const gone = new Set(questionsOf(key, words, bank)!.words.map(({ word }) => word));
    const less = words.map((word) => (gone.has(word.word) ? { ...word, retired: true } : word));
    expect(questionsOf(key, less, bank)!.words.map(({ word }) => word)).toEqual([...gone]);
    const next = questionsOf(newKey(less, bank, () => false, seeded(1)), less, bank)!;
    expect(next.words.some(({ word }) => gone.has(word))).toBe(false);
  });
  it("still finds the right words when two in the list share a code", () => {
    const long = [...words, ...Array.from({ length: 9000 }, (_, i) => ({ ...words[i % words.length]!, word: `påhitt ${i}`, meaning: `betydelse ${i}` }))];
    for (let i = 0; i < 200; i++) {
      const asked = questionsOf(newKey(long, bank, () => false, seeded(i)), long, bank)!.words;
      expect(new Set(asked.map(({ word }) => word)).size).toBe(10);
    }
  });

  it("names every question differently", () => {
    expect(new Set(bank.map(itemCode)).size).toBe(bank.length);
  });

  it("keeps questions, results and names in the link", () => {
    const players = [player("Åsa Öberg 🦊", 14, 402), player("", 0, 660), player("Bo", 20, 95)];
    const code = writeChallenge(key, players);
    expect(code).toMatch(/^[\w.-]+$/);
    expect(code).toMatch(/[a-z0-9]$/);
    expect(readChallenge(code, words, bank)).toMatchObject({ key, players });
  });

  it("gives the same questions and answers when the bank has grown", () => {
    const more = [...words.map((word) => ({ ...word })), { word: "nyord", meaning: "a", wrong: ["b", "c", "d", "e"] }].reverse();
    const extra = [{ ...bank[0]!, id: "b999" }, ...bank];
    const code = writeChallenge(key, [player("A", 3, 9)]);
    const before = readChallenge(code, words, bank)!;
    const after = readChallenge(code, more, extra)!;
    expect(answersOf(after)).toEqual(answersOf(before));
    expect(after.items).toEqual(before.items);
  });

  it("offers each right answer once", () => {
    const challenge = questionsOf(key, words, bank)!;
    const { meanings, orders } = answersOf(challenge);
    challenge.words.forEach(({ meaning }, i) => expect(meanings[i]!.filter((one) => one === meaning)).toHaveLength(1));
    orders.forEach((order) => expect([...order].sort()).toEqual([0, 1, 2, 3]));
    expect(challenge.items.map(gapCount)).toEqual([...EXAM_PATTERN]);
  });

  it("turns down links that are cut off, changed or made of junk", () => {
    const code = writeChallenge(key, [player("Alma", 9, 300)]);
    for (const bad of [code.slice(0, -1), code.slice(0, 40), code.replace(".", ".x"), "", ".", "1.2.3", "%%%", `${code}=`]) {
      expect(readChallenge(bad, words, bank)).toBeNull();
    }
    expect(readChallenge(code, words.slice(0, 5), bank)).toBeNull();
  });

  it("picks unseen questions as long as there are any", () => {
    const fresh = new Set([...words.slice(0, 10).map(({ word }) => word)]);
    const challenge = questionsOf(newKey(words, bank, (id) => !fresh.has(id), seeded(4)), words, bank)!;
    expect(new Set(challenge.words.map(({ word }) => word))).toEqual(fresh);
    expect(questionsOf(newKey(words, bank, () => true, seeded(4)), words, bank)).not.toBeNull();
  });

  it("makes names safe to show", () => {
    expect(cleanName("  Alma\n\u202e  Ek ")).toBe("Alma Ek");
    expect([...cleanName("x".repeat(50))]).toHaveLength(20);
  });

  it("adds new players once and ranks by answers, then time", () => {
    const [a, b, c] = [player("A", 12, 300), player("B", 12, 280), player("C", 15, 600)];
    const all = join([a, b], [b, c, a]);
    expect(all).toEqual([a, b, c]);
    expect(ranking(all)).toEqual([c, b, a]);
    expect(points(c)).toBe(15);
  });
});

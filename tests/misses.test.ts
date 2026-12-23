import { expect, it } from "vitest";
import { pickMissed } from "../src/core/misses.ts";
import { readingTasks, wordTask, type ReadingText } from "../src/core/reading.ts";
import { seeded } from "../src/core/random.ts";
import rawTexts from "../src/data/reading.json";
import rawWords from "../src/data/words.json";
import type { Word } from "../src/core/words.ts";

const words = (rawWords as Word[]).slice(0, 40).map(wordTask);
const texts = (rawTexts as ReadingText[]).slice(0, 8).flatMap(readingTasks);

it("takes missed questions from every part, in the order of the exam", () => {
  const round = pickMissed([...texts, ...words], 10, seeded(1));
  expect(round).toHaveLength(10);
  expect(new Set(round.map(({ id }) => id)).size).toBe(10);
  // Many missed words must not push out the few missed texts.
  expect(round.filter(({ part }) => part === "ord").length).toBeLessThan(10);
  expect(round[0]!.part).toBe("ord");
  const read = round.flatMap(({ reading }) => (reading ? [reading.text.id] : []));
  expect(read.filter((id, i) => id !== read[i - 1]).length).toBe(new Set(read).size);
});

it("takes what there is when that is fewer than asked for", () => {
  expect(pickMissed(words.slice(0, 3), 10)).toHaveLength(3);
  expect(pickMissed([], 10)).toEqual([]);
});

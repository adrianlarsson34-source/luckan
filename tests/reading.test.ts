import { describe, expect, it } from "vitest";
import { buildExams } from "../src/core/exam.ts";
import { aroundGap, buildPasses, buildUnits, PARTS, readingTasks, taskOrders, type ReadingText } from "../src/core/reading.ts";
import { seeded } from "../src/core/random.ts";
import type { MekItem } from "../src/core/types.ts";
import type { Word } from "../src/core/words.ts";
import bank from "../src/data/bank.json";
import rawTexts from "../src/data/reading.json";
import words from "../src/data/words.json";
import { firstReadingTries, isRunning, isSavedRun, newRun } from "../src/ui/run.ts";

const TEXTS = rawTexts as ReadingText[];
const PASSES = buildPasses(words as Word[], buildExams(bank as MekItem[]), TEXTS);

describe("reading texts", () => {
  it.each(TEXTS)("$id is complete", ({ text, kind, questions }) => {
    for (const { question, options, answer, why, wrong, quote, level } of questions) {
      expect([1, 2, 3]).toContain(level);
      expect(text).toContain(quote);
      expect(new Set(options).size).toBe(4);
      expect(why).not.toBe("");
      expect(wrong.map((reason) => reason === "")).toEqual(options.map((_, i) => i === answer));
      expect(question === "").toBe(kind === "cloze");
    }
    if (kind === "cloze") expect(text.match(/\[\d\]/g)).toEqual(questions.map((_, i) => `[${i + 1}]`));
  });
  it("puts every question in one unit", () => {
    const ids = buildUnits(TEXTS).flatMap(({ tasks }) => tasks.map(({ id }) => id));
    expect(ids).toHaveLength(225);
    expect(new Set(ids).size).toBe(225);
  });
});

describe("the sentence above the options", () => {
  it("is found for every gap and is one sentence", () => {
    for (const { id, kind, text } of TEXTS.filter(({ kind }) => kind === "cloze")) {
      for (const gap of [1, 2, 3, 4, 5]) {
        const [before, after] = aroundGap(text, gap);
        expect(before.length + after.length, `${id} ${kind} ${gap}`).toBeGreaterThanOrEqual(20);
        expect(before.length + after.length, `${id} ${gap}`).toBeLessThan(330);
        expect(text).toContain(`${before}[${gap}]${after}`);
      }
    }
  });
});

describe("whole tests", () => {
  it("have ten questions from each subtest in the order of the exam", () => {
    expect(PASSES).toHaveLength(10);
    for (const pass of PASSES) expect(pass.map(({ part }) => part)).toEqual(PARTS.flatMap(({ id }) => Array(10).fill(id)));
  });
  it("never share a question", () => {
    const ids = PASSES.flat().map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("only ask for words from real exams", () => {
    expect(PASSES.flat().every(({ word }) => !word || word.exam)).toBe(true);
  });
  it("spread the right letters evenly", () => {
    const orders = taskOrders(PASSES[0]!, seeded(1));
    PASSES[0]!.forEach(({ options }, i) => expect(orders[i]!.toSorted()).toEqual(options.map((_, option) => option)));
    for (const { id } of PARTS) {
      const slots = PASSES[0]!.flatMap(({ part, answer }, i) => (part === id ? orders[i]!.indexOf(answer) : []));
      const most = Math.max(...slots.map((slot) => slots.filter((other) => other === slot).length));
      expect(most).toBeLessThanOrEqual(3);
    }
  });
});

describe("runs", () => {
  const run = newRun(1, PASSES[0]!, 0);
  it("can be saved and read back", () => {
    expect(isSavedRun(JSON.parse(JSON.stringify(run)))).toBe(true);
    expect(isSavedRun({ ...run, picks: [9, ...run.picks.slice(1)] })).toBe(false);
    expect(isSavedRun({ ...run, orders: [] })).toBe(false);
  });
  it("end after 55 minutes", () => {
    expect(isRunning(run, 54 * 60_000)).toBe(true);
    expect(isRunning(run, 55 * 60_000)).toBe(false);
  });
  it("count Swedish and English apart", () => {
    const [las, elf] = [TEXTS[0]!, TEXTS.at(-1)!].map((text) => readingTasks(text)[0]!.id) as [string, string];
    const results = { [las]: { first: true, last: true }, [elf]: { first: false, last: true } };
    expect(firstReadingTries(results, "las")).toEqual({ right: 1, total: 1 });
    expect(firstReadingTries(results, "elf")).toEqual({ right: 0, total: 1 });
  });
});

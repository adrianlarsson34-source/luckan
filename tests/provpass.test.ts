import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import raw from "../src/data/provpass.json";
import told from "../src/data/provsvar.json";
import words from "../src/data/words.json";
import { booklet, byPart, count, dayText, normed, PARTS, rightIn, type OldExam } from "../src/core/provpass.ts";
import { merge } from "../src/core/sync.ts";

const EXAMS = raw as OldExam[];

describe("old exams", () => {
  it("has a full key with possible letters for every part", () => {
    expect(EXAMS).toHaveLength(28);
    for (const { passes } of EXAMS) {
      expect(passes.map(({ kind }) => kind).sort()).toEqual(["kvant", "kvant", "verbal", "verbal"]);
      for (const { kind, key } of passes) {
        const letters = [...key];
        expect(letters).toHaveLength(count(kind, true));
        for (const { from, to, options } of PARTS[kind]) for (const letter of letters.slice(from - 1, to)) expect("ABCDE".slice(0, options)).toContain(letter);
      }
    }
  });
  it("links every part to a booklet of its own", () => {
    const links = EXAMS.flatMap(({ passes }) => passes.map(booklet));
    expect(new Set(links).size).toBe(112);
    // The start page says how many there are.
    expect(readFileSync("src/ui/Idea.tsx", "utf8")).toContain("OLD_PASSES = 112;");
    for (const link of links) expect(link).toMatch(/^https:\/\/www\.studera\.nu\/globalassets\/05-hogskoleprovet\/hp-.+\.pdf$/);
  });
  it("has score tables that rise from zero", () => {
    for (const { verbal, kvant } of EXAMS) for (const table of [verbal, kvant]) {
      expect(table).toHaveLength(21);
      expect(table[0]).toBe(0);
      expect(table.every((lowest, i) => !i || lowest > table[i - 1]!)).toBe(true);
    }
  });
  it("has options that agree with the official key and our word list", () => {
    const meanings = new Map(words.map(({ word, meaning }) => [word.toLowerCase(), meaning.toLowerCase()]));
    const all = told as Record<string, { pages: number[]; ord?: string[][]; mek?: string[][]; las?: string[]; why?: string[] }>;
    let same = 0;
    for (const { day, passes } of EXAMS) for (const { n, kind, key } of passes) {
      const { pages, ord, mek, las, why } = all[`${day}/${n}`]!;
      expect(pages).toHaveLength(count(kind));
      expect(pages.every((page, i) => page >= (pages[i - 1] ?? 2))).toBe(true);
      if (kind === "kvant") continue;
      expect([ord!.map(({ length }) => length), mek!.map(({ length }) => length)]).toEqual([Array(10).fill(6), Array(10).fill(4)]);
      for (const [i, [word, ...options]] of ord!.entries()) if (meanings.get(word!.toLowerCase()) === options["ABCDE".indexOf(key[i]!)]!.toLowerCase()) same++;
      if (las) expect(las.length === 10 && las.every((text) => text.length > 40)).toBe(true);
      if (why) expect(why.every((text) => text.length > 40)).toBe(true);
    }
    // Some words have a fuller meaning in our list than on the exam.
    expect(same).toBeGreaterThan(510);
    expect(Object.values(all).filter(({ why }) => why)).toHaveLength(16);
  });
  it("marks and scores", () => {
    const [exam] = EXAMS as [OldExam];
    const pass = exam.passes.find(({ kind }) => kind === "verbal")!;
    expect(count("verbal")).toBe(30);
    expect(rightIn(pass, pass.key)).toBe(40);
    expect(rightIn(pass, pass.key.slice(0, 30))).toBe(30);
    expect(rightIn(pass, "-".repeat(30))).toBe(0);
    expect(normed(exam.verbal, 60, 60)).toBe(2);
    expect(normed(exam.verbal, 20, 80)).toBe(0);
    expect(normed(exam.verbal, 21, 80)).toBe(0.1);
  });
  it("tells how each subtest went", () => {
    const [exam] = EXAMS as [OldExam];
    const pass = exam.passes.find(({ kind }) => kind === "verbal")!;
    const picks = `-${pass.key[1] === "A" ? "B" : "A"}${pass.key.slice(2, 30)}`;
    expect(byPart(pass, picks, [])[0]).toMatchObject({ name: "ORD", right: 8, asked: 10, wrong: [2], empty: [1], usual: null });
    const other = { pass, picks: pass.key.slice(0, 30) };
    const maths = { pass: exam.passes.find(({ kind }) => kind === "kvant")!, picks: "-".repeat(40) };
    expect(byPart(pass, picks, [other, maths]).map(({ usual }) => usual)).toEqual([10, 10, 10]);
  });
  it("marks the English questions only when they were answered", () => {
    const pass = EXAMS[0]!.passes.find(({ kind }) => kind === "verbal")!;
    expect(byPart(pass, pass.key.slice(0, 30), []).map(({ name }) => name)).toEqual(["ORD", "LÄS", "MEK"]);
    const without = { pass, picks: pass.key.slice(0, 30) };
    expect(byPart(pass, pass.key, [without]).at(-1)).toMatchObject({ name: "ELF", right: 10, asked: 10, usual: null });
  });
  it("accepts both letters where the official key does", () => {
    const pass = EXAMS.find(({ day }) => day === "2019-04-06")!.passes.find(({ n }) => n === 1)!;
    expect(rightIn(pass, `${"-".repeat(32)}C`)).toBe(1);
    expect(rightIn(pass, `${"-".repeat(32)}D`)).toBe(1);
    expect(rightIn(pass, `${"-".repeat(32)}A`)).toBe(0);
  });
  it("names the day", () => expect(dayText("2022-03-12")).toEqual({ term: "Våren 2022", date: "12 mars" }));
  it("keeps the latest result from two places", () => {
    expect(merge("luckan.provpass", { a: { at: 2 }, b: { at: 1 } }, { a: { at: 1 }, b: { at: 3 }, c: { at: 1 } })).toEqual({ a: { at: 2 }, b: { at: 3 }, c: { at: 1 } });
  });
});

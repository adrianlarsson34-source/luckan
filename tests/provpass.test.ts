import { describe, expect, it } from "vitest";
import raw from "../src/data/provpass.json";
import { booklet, byPart, count, dayText, normed, PARTS, rightIn, type OldExam } from "../src/core/provpass.ts";
import { englishKey } from "../src/ui/OldEnglish.tsx";
import { merge } from "../src/core/sync.ts";

const EXAMS = raw as OldExam[];

describe("old exams", () => {
  it("has a full key with possible letters for every part", () => {
    expect(EXAMS).toHaveLength(28);
    for (const { passes } of EXAMS) {
      expect(passes.map(({ kind }) => kind).sort()).toEqual(["kvant", "kvant", "verbal", "verbal"]);
      for (const { kind, key } of passes) {
        const letters = [...key];
        // The booklets lack the English questions.
        const last = kind === "verbal" ? 30 : 40;
        expect(letters).toHaveLength(last);
        expect(count(kind)).toBe(40);
        for (const { from, to, options } of PARTS[kind].filter((part) => part.to <= last)) for (const letter of letters.slice(from - 1, to)) expect("ABCDE".slice(0, options)).toContain(letter);
      }
    }
  });
  it("links every part to a booklet of its own", () => {
    const links = EXAMS.flatMap(({ passes }) => passes.map(booklet));
    expect(new Set(links).size).toBe(112);
    for (const link of links) expect(link).toMatch(/^https:\/\/www\.studera\.nu\/globalassets\/05-hogskoleprovet\/hp-.+\.pdf$/);
  });
  it("has score tables that rise from zero", () => {
    for (const { verbal, kvant } of EXAMS) for (const table of [verbal, kvant]) {
      expect(table).toHaveLength(21);
      expect(table[0]).toBe(0);
      expect(table.every((lowest, i) => !i || lowest > table[i - 1]!)).toBe(true);
    }
  });
  it("marks and scores", () => {
    const [exam] = EXAMS as [OldExam];
    const pass = exam.passes.find(({ kind }) => kind === "verbal")!;
    expect(rightIn(pass, pass.key)).toBe(30);
    expect(rightIn(pass, "-".repeat(30))).toBe(0);
    expect(normed(exam.verbal, 60, 60)).toBe(2);
    expect(normed(exam.verbal, 20, 80)).toBe(0);
    expect(normed(exam.verbal, 21, 80)).toBe(0.1);
  });
  it("tells how each subtest went", () => {
    const [exam] = EXAMS as [OldExam];
    const pass = exam.passes.find(({ kind }) => kind === "verbal")!;
    const picks = `-${pass.key[1] === "A" ? "B" : "A"}${pass.key.slice(2)}`;
    expect(byPart(pass, picks, [])[0]).toMatchObject({ name: "ORD", right: 8, asked: 10, wrong: [2], empty: [1], usual: null });
    const other = { pass, picks: pass.key };
    const maths = { pass: exam.passes.find(({ kind }) => kind === "kvant")!, picks: "-".repeat(40) };
    expect(byPart(pass, picks, [other, maths]).map(({ usual }) => usual)).toEqual([10, 10, 10]);
  });
  it("has ten English questions of our own for every verbal part, with the key spread over the letters", () => {
    for (let nth = 0; nth < 56; nth++) {
      const key = englishKey(nth);
      expect(key).toMatch(/^[A-D]{10}$/);
      expect(new Set(key).size).toBe(4);
    }
    // Saved answers are letters, so the order must never change.
    expect(englishKey(0)).toBe("ABDCABBDCA");
  });
  it("names the day", () => expect(dayText("2022-03-12")).toEqual({ term: "Våren 2022", date: "12 mars" }));
  it("keeps the latest result from two places", () => {
    expect(merge("luckan.provpass", { a: { at: 2 }, b: { at: 1 } }, { a: { at: 1 }, b: { at: 3 }, c: { at: 1 } })).toEqual({ a: { at: 2 }, b: { at: 3 }, c: { at: 1 } });
  });
});

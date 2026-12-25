import { describe, expect, it } from "vitest";
import { decimal, estimate, estimateTogether, mostToGain, QUANTITATIVE, QUESTIONS, scaled, VERBAL } from "../src/core/scale.ts";
import { emptyProgress, firstTries, recordAnswer } from "../src/ui/store.ts";

describe("scaled score", () => {
  it("follows the official table at both ends of a step", () => {
    const rows = [[0, 0], [20, 0], [21, 0.1], [22, 0.1], [37, 0.6], [38, 0.7], [48, 0.9], [49, 1], [51, 1], [66, 1.5], [74, 1.9], [75, 2], [80, 2]];
    for (const [correct, score] of rows) expect(scaled(correct!)).toBe(score);
    expect(VERBAL.from).toHaveLength(21);
  });

  it("estimates from the share of correct answers", () => {
    expect(estimate(17, 20).score).toBe(1.6); // 68 of 80
    expect(estimate(7, 20).score).toBe(0.4); // 28 of 80
    expect(estimate(0, 10)).toMatchObject({ score: 0, low: 0 });
    expect(estimate(10, 10)).toMatchObject({ score: 2, high: 2 });
  });

  it("gives a narrower range with more answers", () => {
    const width = (right: number, total: number) => estimate(right, total).high - estimate(right, total).low;
    expect(width(7, 10)).toBeGreaterThan(width(70, 100));
  });

  it("lets two subtests count equally", () => {
    const together = estimateTogether([{ right: 10, total: 10 }, { right: 20, total: 40 }]);
    expect(together.score).toBe(1.3); // 75 percent is 60 of 80
  });

  it("is written with a decimal comma", () => expect(decimal(1)).toBe("1,0"));
});

describe("first tries", () => {
  it("does not count a question that is done again", () => {
    let progress = recordAnswer(emptyProgress, "a", false);
    progress = recordAnswer(progress, "a", true);
    progress = recordAnswer(progress, "b", true);
    expect(firstTries(progress)).toEqual({ right: 1, total: 2 });
    expect(firstTries(progress, [{ id: "a" }, { id: "never seen" }])).toEqual({ right: 0, total: 1 });
  });

  it("reads results saved before first tries were stored", () => {
    const answers = { a: { right: 2, wrong: 0, last: true }, b: { right: 1, wrong: 1, last: true } };
    expect(firstTries({ ...emptyProgress, answers })).toEqual({ right: 1, total: 2 });
  });
});

describe("the quantitative part", () => {
  it("has 80 questions in each half, and counts a subtest by its size", () => {
    expect(QUESTIONS.xyz + QUESTIONS.kva + QUESTIONS.nog + QUESTIONS.dtk).toBe(80);
    const parts = [{ right: 10, total: 10, size: QUESTIONS.xyz }, { right: 0, total: 10, size: QUESTIONS.nog }];
    expect(estimateTogether(parts, QUANTITATIVE).score).toBe(scaled(53, QUANTITATIVE));
  });
  it("points at the subtest where most questions are missed", () => {
    expect(mostToGain([{ id: "nog", tries: { right: 4, total: 10 } }, { id: "xyz", tries: { right: 6, total: 10 } }])!.id).toBe("xyz");
  });
});

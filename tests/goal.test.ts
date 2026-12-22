import { describe, expect, it } from "vitest";
import { LEVELS, wordsFor } from "../src/core/goal.ts";

describe("goal", () => {
  it("suggests more words for a higher score", () => {
    const advice = LEVELS.map((level) => wordsFor(level, 10_000));
    expect(advice).toEqual([900, 1050, 1200, 1350, 1400]);
  });
  it("never suggests more words than there are", () => {
    expect(wordsFor(2, 533)).toBe(533);
  });
});

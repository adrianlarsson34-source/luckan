import { describe, expect, it } from "vitest";
import { BEFORE, during, isHistory, keepToday, mergeHistory, type Counts, type History } from "../src/core/history.ts";

const counts = (mek: [number, number], ord: [number, number] = [0, 0]): Counts => ({ ord, las: [0, 0], mek, elf: [0, 0] });
const WEEK = ["2026-12-21", "2026-12-22", "2026-12-23"];

describe("how the answers have gone over time", () => {
  it("keeps what was there before apart from what is new", () => {
    let history: History = keepToday({}, "2026-12-22", counts([5, 10]), true);
    expect(Object.keys(history)).toEqual([BEFORE]);
    expect(during(history, WEEK)).toEqual({ right: 0, total: 0 });
    history = keepToday(history, "2026-12-22", counts([8, 14]), false);
    history = keepToday(history, "2026-12-23", counts([9, 16], [1, 2]), false);
    expect(during(history, WEEK)).toEqual({ right: 5, total: 8 });
    expect(during(history, WEEK, ["mek"])).toEqual({ right: 4, total: 6 });
    expect(during(history, ["2026-12-23"])).toEqual({ right: 2, total: 4 });
    expect(keepToday(history, "2026-12-24", counts([9, 16], [1, 2]), true)).toBe(history);
  });
  it("starts at once for a new visitor", () => {
    expect(keepToday({}, "2026-12-22", counts([0, 0]), true)).toEqual({});
    expect(during(keepToday({}, "2026-12-22", counts([1, 1]), false), WEEK)).toEqual({ right: 1, total: 1 });
  });
  it("says nothing about a week when the statistics were cleared", () => {
    const history = { "2026-12-20": counts([9, 10]), "2026-12-22": counts([0, 1]) };
    expect(during(history, WEEK)).toBeNull();
  });
  it("joins two devices and turns down what it can't read", () => {
    expect(mergeHistory({ a: counts([1, 2]) }, { a: counts([3, 5]), b: counts([0, 1]) })).toEqual({ a: counts([3, 5]), b: counts([0, 1]) });
    expect(isHistory({ a: counts([1, 2]) })).toBe(true);
    expect(isHistory({ a: { mek: 3 } } as never)).toBe(false);
  });
});

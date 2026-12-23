import { describe, expect, it } from "vitest";
import { addAnswers, dayKey, daysInRow, estimatedTime, monthOf, monthsTo, durationShort, durationText, sumOf, weekOf, withTraces } from "../src/core/days.ts";
import { hardest, Rating, remembered, review, type Deck } from "../src/core/memory.ts";
import { merge } from "../src/core/sync.ts";

const DAY = 86_400_000;
/** A Wednesday. */
const now = new Date(2027, 0, 13, 12).getTime();

describe("the days someone has practised", () => {
  it("counts answers and days in a row, also before today's first answer", () => {
    const two = addAnswers(addAnswers({}, now - 2 * DAY), now - DAY, 4);
    expect(two[dayKey(now - DAY)]).toBe(4);
    expect(daysInRow(two, now)).toBe(2);
    expect(daysInRow(addAnswers(two, now), now)).toBe(3);
    expect(daysInRow(two, now + 2 * DAY)).toBe(0);
  });
  it("lets one missed day a week pass without breaking the row", () => {
    const on = (...backs: number[]) => backs.reduce((days, back) => addAnswers(days, now - back * DAY), {});
    expect(daysInRow(on(1, 2), now + DAY)).toBe(2);
    expect(daysInRow(on(0, 1, 3, 4), now)).toBe(4);
    expect(daysInRow(on(0, 1, 4, 5), now)).toBe(2);
    expect(daysInRow(on(0, 2, 4), now)).toBe(2);
    expect(daysInRow(on(0, 2, 3, 4, 5, 6, 7, 9), now)).toBe(8);
    expect(daysInRow(on(0, 2, 3, 4, 5, 6, 8), now)).toBe(6);
  });
  it("shows a whole month that starts on the right weekday, and leaves the days to come open", () => {
    const { before, days } = monthOf(addAnswers({}, now, 3), now, 0);
    // The first of January 2027 is a Friday.
    expect(before).toBe(4);
    expect(days).toHaveLength(31);
    expect(days.slice(11, 14)).toEqual([{ day: "2027-01-12", count: 0 }, { day: "2027-01-13", count: 3 }, { day: "2027-01-14", count: null }]);
    expect(monthOf({}, now, -1).days[0]!.day).toBe("2026-12-01");
    expect(monthOf({}, now, 1).days).toHaveLength(28);
  });
  it("counts months across a new year", () => {
    expect(monthsTo("2027-04-10", now)).toBe(3);
    expect(monthsTo("2026-12-21", now)).toBe(-1);
  });
  it("counts a week from Monday", () => {
    const days = addAnswers(addAnswers(addAnswers({}, now, 3), now - 2 * DAY, 4), now - 3 * DAY, 50);
    expect(sumOf(days, weekOf(now))).toBe(7);
    expect(weekOf(now)).toEqual(["2027-01-11", "2027-01-12", "2027-01-13"]);
    expect(weekOf(now, 1)).toHaveLength(7);
    expect(weekOf(now, 1)[0]).toBe("2027-01-04");
    expect(sumOf(days, weekOf(now, 1))).toBe(50);
  });
  it("writes time in hours and minutes", () => {
    expect([0, 5, 60, 119, 3600, 7500].map(durationText)).toEqual(["0 min", "1 min", "1 min", "1 min", "1 tim", "2 tim 5 min"]);
    expect([0, 5, 720, 7500, 36_000].map(durationShort)).toEqual(["0:00", "0:01", "0:12", "2:05", "10:00"]);
  });
  it("does not let old traces change what has been counted", () => {
    expect(withTraces({ [dayKey(now)]: 7 }, [now, now - DAY])).toEqual({ [dayKey(now)]: 7, [dayKey(now - DAY)]: 1 });
  });
  it("estimates the time of days before it was measured", () => {
    const start = new Date(2026, 11, 22, 20).getTime();
    const words = Array.from({ length: 31 }, (_, i) => ({ at: start + i * 60_000 }));
    // Half an hour of words, a test of eight minutes a bit later, and one lone word the day after, when the time was measured.
    const traces = [...words, { at: start + 60 * 60_000, seconds: 480 }, { at: start + DAY }];
    expect(estimatedTime(traces)).toEqual({ "2026-12-22": 30 * 60 + 10 + 480 });
    // The test and the words overlap.
    expect(estimatedTime([...words, { at: start + 30 * 60_000, seconds: 480 }])).toEqual({ "2026-12-22": 30 * 60 + 10 });
  });
  it("keeps the higher number when two devices meet", () => {
    expect(merge("luckan.dagar", { a: 3, b: 1 }, { a: 2, c: 5 })).toEqual({ a: 3, b: 1, c: 5 });
  });
});

describe("what the word statistics say", () => {
  const known = review(review({}, "a", Rating.Good, now), "a", Rating.Good, now + 700_000);
  it("expects fewer words to be remembered as time goes, and none that was just missed", () => {
    const deck: Deck = Object.fromEntries(Array.from({ length: 100 }, (_, i) => [`${i}`, known.a!]));
    expect(remembered(deck, now + 700_000)).toBe(100);
    expect(remembered(deck, now + 60 * DAY)).toBeLessThan(80);
    expect(remembered(review({}, "b", Rating.Again, now), now)).toBe(0);
  });
  it("lists missed words only", () => {
    expect(hardest(review(known, "b", Rating.Again, now), 5)).toEqual(["b"]);
  });
});

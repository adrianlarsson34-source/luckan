import { describe, expect, it } from "vitest";
import { addAnswers, calendar, dayKey, daysInRow, withTraces } from "../src/core/days.ts";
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
    expect(daysInRow(two, now + DAY)).toBe(0);
  });
  it("shows whole weeks and leaves the days to come open", () => {
    const weeks = calendar(addAnswers({}, now, 3), now, 2);
    expect(weeks.map((week) => week[0]!.day)).toEqual(["2027-01-04", "2027-01-11"]);
    expect(weeks[1]!.map(({ count }) => count)).toEqual([0, 0, 3, null, null, null, null]);
  });
  it("does not let old traces change what has been counted", () => {
    expect(withTraces({ [dayKey(now)]: 7 }, [now, now - DAY])).toEqual({ [dayKey(now)]: 7, [dayKey(now - DAY)]: 1 });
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

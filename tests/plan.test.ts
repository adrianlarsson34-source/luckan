import { beforeEach, describe, expect, it, vi } from "vitest";
import { dailyState } from "../src/core/daily.ts";
import { beforeExam, bringBack, dueWords, LAST_LAP, minutesFor, newPerDay, paceForAll, Rating, replan, review, waits, type Deck } from "../src/core/memory.ts";
import { stillWaiting } from "../src/core/queue.ts";
import type { MekItem } from "../src/core/types.ts";
import rawBank from "../src/data/bank.json";
import rawWords from "../src/data/words.json";

const bank = rawBank as MekItem[];
const DAY = 86_400_000;
const now = new Date(2027, 0, 10, 12).getTime();
const exam = new Date(2027, 3, 10).getTime();

describe("a word from a missed MEK question", () => {
  it("becomes a word to repeat today", () => {
    expect(dueWords(bringBack({}, "a", now), now)).toEqual(["a"]);
  });
  it("comes back early but keeps what is known about it", () => {
    const known = review({}, "a", Rating.Easy, now - 3 * DAY);
    const back = bringBack(known, "a", now);
    expect(dueWords(known, now)).toEqual([]);
    expect(dueWords(back, now)).toEqual(["a"]);
    expect(back.a!.stability).toBe(known.a!.stability);
  });
});

describe("exam day", () => {
  it("moves words that would come back after the exam to the last two weeks, spread out", () => {
    const days = rawWords.map(({ word }) => (exam - beforeExam(exam + 40 * DAY, word, now, exam)) / DAY);
    expect(Math.min(...days)).toBeGreaterThan(0);
    expect(Math.max(...days)).toBeLessThanOrEqual(LAST_LAP);
    expect(new Set(days.map(Math.floor)).size).toBe(LAST_LAP - 1);
  });
  it("leaves the rest alone", () => {
    expect(beforeExam(now + 3 * DAY, "a", now, exam)).toBe(now + 3 * DAY);
    expect(beforeExam(now + 300 * DAY, "a", now, null)).toBe(now + 300 * DAY);
    expect(beforeExam(exam + 9 * DAY, "a", exam + DAY, exam)).toBe(exam + 9 * DAY);
  });
  it("plans the deck anew and back again", () => {
    let deck: Deck = {};
    for (let time = now, i = 0; i < 6; i++, time = deck["ord"]!.due) deck = review(deck, "ord", Rating.Easy, time);
    const near = replan(deck, now, exam);
    expect(near["ord"]!.due).toBeLessThan(exam);
    expect(replan(near, now, null)["ord"]!.due).toBeGreaterThan(exam);
  });
  it("suggests a pace that is neither slow nor hopeless", () => {
    expect(newPerDay(533, now, exam)).toBe(10);
    expect(newPerDay(533, new Date(2027, 1, 24, 12).getTime(), exam)).toBe(18);
    expect(newPerDay(533, exam - 20 * DAY, exam)).toBe(25);
    expect(newPerDay(533, now, null)).toBe(10);
    expect(newPerDay(9476, now, exam)).toBe(25);
  });
  it("tells what every word before the exam would take", () => {
    expect(paceForAll(760, now, exam)).toBe(10);
    expect(paceForAll(9476, now, exam)).toBe(125);
    expect(paceForAll(9476, now, null)).toBeNull();
    expect(paceForAll(9476, exam - 5 * DAY, exam)).toBeNull();
    expect([minutesFor(10), minutesFor(25), minutesFor(100)]).toEqual([10, 25, 90]);
  });
  it("says how long a word waits", () => {
    const deck = review({}, "ord", Rating.Easy, now);
    expect(waits({ ...deck["ord"]!, due: now + 2 * DAY }, now)).toBe("om 2 dagar");
    expect(waits({ ...deck["ord"]!, due: now + DAY }, now)).toBe("i morgon");
    expect(waits({ ...deck["ord"]!, due: now + 21 * DAY }, now)).toBe("om 3 veckor");
  });
});

describe("saved values", () => {
  it("skips words another tab has finished", () => {
    const deck = review({}, "klar", Rating.Easy, now);
    expect(stillWaiting(["klar", "ny", "till"], deck, now, 1)).toEqual(["ny"]);
  });
  it("keeps today's question when the bank grows", () => {
    const { item } = dailyState(bank, 3, undefined);
    const grown = [...bank, { ...bank[0]!, id: "b900" }];
    expect(dailyState(grown, 3, { id: item.id, option: 1 })).toEqual({ item, chosen: 1 });
    expect(dailyState(bank, 3, 2).chosen).toBeNull();
  });

  describe("backup", () => {
    beforeEach(() => {
      const kept = new Map<string, string>();
      vi.stubGlobal("localStorage", { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) });
    });
    it("takes only what can be used", async () => {
      const { restore } = await import("../src/ui/store.ts");
      expect(restore('{"luckan.memory":"hej"}')).toBe(false);
      expect(restore('{"luckan.okänd":"{}"}')).toBe(false);
      expect(restore(JSON.stringify({ "luckan.memory": JSON.stringify(review({}, "ord", Rating.Good, now)), "luckan.practice": '{"picks":null}' }))).toBe(true);
      expect(localStorage.getItem("luckan.memory")).toContain("ord");
      expect(localStorage.getItem("luckan.practice")).toBeNull();
    });
  });
});

import { describe, expect, it } from "vitest";
import { finder } from "../src/core/forms.ts";
import { dailyItem, dayNumber, streak } from "../src/core/daily.ts";
import { addSeen, withoutRetired, comesBack, comesBackSoon, countStatuses, dueWords, finishedToday, forecast, newToday, Rating, review, session, statusOf, strength, type Deck, type Grade } from "../src/core/memory.ts";
import { seeded } from "../src/core/random.ts";
import type { MekItem } from "../src/core/types.ts";
import { glossaryOf, newWordRound, pickWords, type Word } from "../src/core/words.ts";
import rawBank from "../src/data/bank.json";
import rawWords from "../src/data/words.json";

const bank = rawBank as MekItem[];
const words: Word[] = rawWords;
const DAY = 24 * 60 * 60 * 1000;

describe("daily question", () => {
  it("counts days from the first one, whatever the time of day", () => {
    expect(dayNumber(new Date(2026, 11, 21, 0, 1))).toBe(1);
    expect(dayNumber(new Date(2026, 11, 21, 23, 59))).toBe(1);
    expect(dayNumber(new Date(2027, 0, 1, 12))).toBe(12);
  });

  it("uses every question once before any comes back", () => {
    for (const start of [1, bank.length + 1]) {
      const ids = bank.map((_, i) => dailyItem(bank, start + i).id);
      expect(new Set(ids).size).toBe(bank.length);
    }
    expect(dailyItem(bank, 5)).toBe(dailyItem(bank, 5));
  });

  it("still works if the visitor's clock is before the first day", () => {
    expect(dailyItem(bank, -40)).toBeDefined();
  });

  it("counts the streak and keeps it until the day is over", () => {
    expect(streak({}, 9)).toBe(0);
    expect(streak({ 7: 0, 8: 1 }, 9)).toBe(2);
    expect(streak({ 7: 0, 8: 1, 9: 2 }, 9)).toBe(3);
    expect(streak({ 6: 0, 7: 0 }, 9)).toBe(2);
    expect(streak({ 5: 0, 6: 0 }, 9)).toBe(0);
  });
});

describe("word test", () => {
  it("has five different meanings for every word", () => {
    expect(words.filter(({ retired }) => !retired).length).toBeGreaterThanOrEqual(9982);
    expect(words.filter(({ retired, exam }) => retired && exam)).toEqual([]);
    expect(new Set(words.map(({ word }) => word)).size).toBe(words.length);
    for (const { meaning, wrong } of words) expect(new Set([meaning, ...wrong]).size).toBe(5);
  });

  it("never calls something wrong that a word also means", () => {
    for (const { word, meaning, wrong, also } of words as Word[]) {
      if (!also) continue;
      expect(also.length, word).toBeGreaterThan(0);
      expect(new Set([meaning, ...wrong, ...also]).size, word).toBe(5 + also.length);
    }
  });

  it("marks the word in every example sentence", () => {
    for (const { word, example } of words) if (example) expect([3, 5, 7], word).toContain(example.split("*").length);
    expect(words.filter(({ exam, retired, example }) => exam && !retired && !example)).toEqual([]);
  });

  it("explains a word the same way in the MEK questions", () => {
    const meanings = new Map(words.filter(({ exam }) => !exam).map(({ word, meaning }) => [word, meaning]));
    for (const { word, meaning } of glossaryOf(bank)) expect(meanings.get(word) ?? meaning, word).toBe(meaning);
  });

  it("asks unseen words first and spreads the right answers over the letters", () => {
    const results = Object.fromEntries(words.slice(0, -5).map(({ word }, i) => [word, { first: true, last: i > 2 }]));
    const picked = pickWords(words, results, 10, seeded(3));
    expect(picked.slice(0, 5).every(({ word }) => !results[word])).toBe(true);
    expect(picked.slice(5, 8).every(({ word }) => results[word]!.last === false)).toBe(true);
    const round = newWordRound(picked, seeded(4));
    const slots = round.options.map((options, i) => options.indexOf(picked[i]!.meaning)).sort();
    expect(slots).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });
});

describe("spaced repetition", () => {
  it("forgets words that were taken out of practice, and nothing else", () => {
    const deck = review(review({}, "ett", Rating.Good, 0), "två", Rating.Good, 0);
    expect(Object.keys(withoutRetired(deck, new Set(["ett"])))).toEqual(["två"]);
    expect(withoutRetired(deck, new Set(["tre"]))).toBe(deck);
  });

  const start = new Date(2027, 0, 10, 12).getTime();

  /** Reviews a word each time it is due and returns the waits in days. */
  function waits(grades: Grade[]) {
    let deck: Deck = {};
    let now = start;
    const days = grades.map((grade) => {
      deck = review(deck, "koncis", grade, now);
      const wait = (deck.koncis!.due - now) / DAY;
      now = deck.koncis!.due;
      return wait;
    });
    return { days, deck, now };
  }

  it("waits longer and longer while the word is remembered", () => {
    const { days, deck } = waits([Rating.Good, Rating.Good, Rating.Good, Rating.Good, Rating.Good]);
    expect(days[0]).toBeLessThan(0.02);
    for (let i = 1; i < days.length; i++) expect(days[i]!).toBeGreaterThan(days[i - 1]!);
    expect(statusOf(deck.koncis)).toBe("learned");
    expect(countStatuses(words, deck)).toEqual({ new: words.length - 1, learning: 0, known: 0, learned: 1 });
    expect(strength(deck.koncis)).toBe(1);
  });

  it("brings a forgotten word back in the same sitting and then waits less than before", () => {
    const { deck, now } = waits([Rating.Good, Rating.Good, Rating.Good, Rating.Good]);
    const forgotten = review(deck, "koncis", Rating.Again, now);
    expect(comesBackSoon(forgotten.koncis!, now)).toBe(true);
    expect(forgotten.koncis!.stability).toBeLessThan(deck.koncis!.stability);
    expect(statusOf(forgotten.koncis)).toBe("learning");
  });

  it("does not call a word hard for being missed several times on its first day", () => {
    const { Again, Good } = Rating;
    const once = waits([Again, Good, Good, Good, Good]);
    const often = waits([Again, Again, Again, Again, Good, Good, Good, Good]);
    expect(often.deck.koncis!.difficulty).toBeCloseTo(once.deck.koncis!.difficulty, 0);
    expect(often.days.at(-1)!).toBeLessThan(once.days.at(-1)!);
    // A miss on a later day still counts.
    expect(review(once.deck, "koncis", Again, once.now).koncis!.difficulty).toBeGreaterThan(once.deck.koncis!.difficulty + 1);
  });

  it("does not believe a right answer straight after a miss", () => {
    const { Again, Easy, Good } = Rating;
    const HOUR = 60 * 60_000;
    const missed = review({}, "koncis", Again, start);
    const read = review(missed, "koncis", Easy, start + 10_000);
    expect(comesBack(read.koncis!, start + 10_000)).toBe("om ungefär en timme");
    expect(finishedToday(read, start + 10_000)).toEqual(["koncis"]);
    expect(statusOf(read.koncis)).toBe("learning");
    expect(read.koncis!.stability).toBe(missed.koncis!.stability);
    expect(dueWords(read, start + HOUR)).toEqual(["koncis"]);
    const later = review(read, "koncis", Easy, start + HOUR);
    expect(comesBack(later.koncis!, start + HOUR)).toBe("i morgon");
    // The next day it is an ordinary word again.
    const next = review(later, "koncis", Good, start + DAY);
    expect(next.koncis!.missed).toBeUndefined();
    expect(next.koncis!.scheduled_days).toBeGreaterThan(1);
    // A learned word that slips is treated the same way.
    const { deck, now } = waits([Good, Good, Good, Good]);
    const slipped = review(review(deck, "koncis", Again, now), "koncis", Easy, now + 10_000);
    expect(slipped.koncis!.due - now).toBeLessThanOrEqual(HOUR + 10_000);
  });

  it("treats a few minutes across midnight as the same day", () => {
    const late = new Date(2027, 0, 11, 23, 50).getTime();
    const MINUTE = 60_000;
    const { Again, Good, Hard } = Rating;
    // Put off until tomorrow ten minutes before midnight, a word must not be asked again ten minutes after it.
    const done = review(review({}, "koncis", Good, late - 10 * MINUTE), "koncis", Hard, late);
    expect(done.koncis!.scheduled_days).toBeGreaterThan(0);
    expect(comesBackSoon(done.koncis!, late + 20 * MINUTE)).toBe(false);
    expect(comesBackSoon(done.koncis!, late + 3 * DAY)).toBe(true);
    // An answer straight after a miss proves as little when midnight falls between them.
    const missed = review({}, "koncis", Again, late);
    expect(review(missed, "koncis", Good, late + 15 * MINUTE).koncis!.stability).toBe(missed.koncis!.stability);
    expect(review(missed, "koncis", Good, late + 70 * MINUTE).koncis!.scheduled_days).toBe(1);
  });

  it("does not ask a word over and over when it is remembered with an effort", () => {
    const { Again, Good, Hard } = Rating;
    const once = review({}, "koncis", Hard, start);
    expect(comesBackSoon(once.koncis!, start)).toBe(true);
    expect(review(once, "koncis", Hard, start + 60_000).koncis!.scheduled_days).toBeGreaterThan(0);
    // Remembered the day after a miss, it is done for the day.
    expect(review(review({}, "koncis", Again, start), "koncis", Good, start + DAY).koncis!.scheduled_days).toBeGreaterThan(0);
  });

  it("does not take reading a meaning for remembering it", () => {
    const added = addSeen({}, "koncis", start);
    expect(statusOf(added.koncis)).toBe("learning");
    expect(added.koncis!.missed).toBe(start);
    expect(addSeen(added, "koncis", start + DAY)).toBe(added);
  });

  it("calls a word that is missed right after a first good answer as hard as a missed one", () => {
    const missed = review({}, "koncis", Rating.Again, start).koncis!.difficulty;
    const guessed = review(review({}, "koncis", Rating.Good, start), "koncis", Rating.Again, start + 60_000);
    expect(guessed.koncis!.difficulty).toBeCloseTo(missed, 3);
  });

  it("works when the clock has been set back", () => {
    const deck = review({}, "koncis", Rating.Easy, start);
    expect(review(deck, "koncis", Rating.Good, start - 3 * DAY).koncis!.scheduled_days).toBeGreaterThan(0);
  });

  it("shows progress from the first answer", () => {
    const easy = review({}, "koncis", Rating.Easy, start);
    expect(statusOf(easy.koncis)).toBe("known");
    expect(finishedToday(easy, start)).toEqual(["koncis"]);
    const unsure = review({}, "koncis", Rating.Again, start);
    expect(statusOf(unsure.koncis)).toBe("learning");
    expect(finishedToday(unsure, start)).toEqual([]);
    expect(strength(undefined)).toBe(0);
    expect(strength(unsure.koncis)).toBeLessThan(strength(easy.koncis));
    expect(strength(easy.koncis)).toBeLessThan(1);
  });

  it("asks a word from the morning of its day, whatever the hour it was last practised", () => {
    const { deck, now } = waits([Rating.Good, Rating.Good]);
    const memory = deck.koncis!;
    expect(now).toBe(memory.due);
    const morning = new Date(memory.due).setHours(6, 0, 0, 0);
    expect(dueWords(deck, morning)).toEqual(["koncis"]);
    expect(dueWords(deck, morning - 7 * 60 * 60 * 1000)).toEqual([]);
  });

  it("says when a word comes back", () => {
    const at = (due: number, days: number) => comesBack({ ...review({}, "koncis", Rating.Easy, start).koncis!, due, scheduled_days: days }, start);
    expect(at(start + 60_000, 0)).toBe("om en stund");
    expect(at(start + DAY, 1)).toBe("i morgon");
    expect(at(start + 3 * DAY, 3)).toBe("på onsdag");
    expect(at(start + 8 * DAY, 8)).toBe("den 18 januari");
  });

  it("counts days by the clock here, not in UTC", () => {
    const evening = new Date(2027, 0, 10, 22).getTime();
    const later = (hour: number) => {
      const learned = review(review({}, "koncis", Rating.Good, evening), "koncis", Rating.Good, evening + 11 * 60_000);
      return review(learned, "koncis", Rating.Good, new Date(2027, 0, 11, hour, 30).getTime()).koncis!.stability;
    };
    expect(later(0)).toBeCloseTo(later(1), 5);
  });

  it("survives being saved as text", () => {
    const { deck, now } = waits([Rating.Good, Rating.Good, Rating.Good]);
    const loaded = JSON.parse(JSON.stringify(deck)) as Deck;
    expect(review(loaded, "koncis", Rating.Good, now)).toEqual(review(deck, "koncis", Rating.Good, now));
  });

  it("takes due words first and limits new ones", () => {
    let deck = review({}, "koncis", Rating.Easy, start - 30 * DAY);
    deck = review(deck, "sirlig", Rating.Easy, start);
    const list = session(words, deck, start, 10, seeded(1));
    expect(list[0]).toBe("koncis");
    expect(list).toHaveLength(11);
    expect(list).not.toContain("sirlig");
    expect(newToday(deck, start)).toBe(1);
    expect(session(words, deck, start, -3)).toEqual(["koncis"]);

    const kinds = [{ word: "a", meaning: "" }, { word: "b", meaning: "", likely: true }, { word: "c", meaning: "", exam: "våren 1977" }, { word: "d", meaning: "", exam: "hösten 2026" }];
    expect(session(kinds, {}, start, 4)).toEqual(["d", "c", "b", "a"]);
  });

  it("counts what is due on the coming days", () => {
    const deck = review(review({}, "koncis", Rating.Again, start), "sirlig", Rating.Easy, start - 40 * DAY);
    expect(forecast(deck, start)).toEqual([2, 0, 0, 0, 0, 0, 0]);
  });
});

describe("finding a word from another form of it", () => {
  const listed = ["införliva", "förädla", "uppdagas", "tillskriva", "förbise", "vederlägga", "åta sig", "uppriven", "enträgen", "porös", "etikett", "kumpan", "dimma", "stam", "fågel", "museum", "museal", "bikta sig", "gå i stå", "härröra", "uttömma", "förströdd", "befästa", "lov"];
  const find = finder(listed.map((word) => ({ word })));
  it.each([
    ["införlivades", "införliva"], ["förädlat", "förädla"], ["uppdagades", "uppdagas"], ["tillskrevs", "tillskriva"], ["förbisåg", "förbise"], ["vederlade", "vederlägga"], ["åtog", "åta sig"],
    ["upprivna", "uppriven"], ["enträgna", "enträgen"], ["poröst", "porös"], ["etiketterna", "etikett"], ["kumpaner", "kumpan"], ["dimmorna", "dimma"], ["stammar", "stam"], ["fåglarna", "fågel"], ["museer", "museum"],
    ["Biktade", "bikta sig"], ["gick i stå", "gå i stå"], ["härrör", "härröra"], ["uttömt", "uttömma"], ["förstrött", "förströdd"], ["befäste", "befästa"], ["lov", "lov"],
  ])("%s", (form, word) => expect([...find(form)]).toEqual([word]));
  it("finds nothing for other words", () => {
    for (const text of ["", " ", "dagen", "stå", "i", "elefanter"]) expect([...find(text)]).toEqual([]);
  });
});

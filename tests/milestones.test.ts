import { expect, it } from "vitest";
import { longestRow, milestones, nextStep } from "../src/core/milestones.ts";

it("finds the longest row of days, across a month and with gaps", () => {
  expect(longestRow({})).toBe(0);
  expect(longestRow({ "2026-12-31": 3, "2027-01-01": 1, "2027-01-02": 5, "2027-01-04": 2, "2027-01-05": 1, "2027-01-06": 0 })).toBe(5);
  expect(longestRow({ "2027-01-01": 1, "2027-01-04": 2, "2027-01-05": 1 })).toBe(2);
  expect(longestRow({ "2027-03-27": 1, "2027-03-28": 1, "2027-03-29": 1 })).toBe(3);
});
it("shows the way to the next step", () => {
  const [row, hours, answers, known] = milestones({ row: 7, seconds: 3 * 3600, answers: 99, known: 1000 });
  expect(nextStep(row!)).toMatchObject({ at: 2, step: 14, left: 7, share: 0 });
  expect(nextStep(hours!)).toMatchObject({ step: 5, left: 2, share: 0.5 });
  expect(nextStep(answers!)).toMatchObject({ at: 0, left: 1 });
  expect(nextStep(known!)).toBeNull();
});

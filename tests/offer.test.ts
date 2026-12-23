import { expect, it } from "vitest";
import { decline, mayOffer, NEVER_ASKED } from "../src/core/offer.ts";

it("asks after the first round, then more and more seldom, and stops after three times", () => {
  let declined = NEVER_ASKED;
  const asked: number[] = [];
  for (let practised = 1; practised <= 40; practised++) {
    if (!mayOffer(declined, practised)) continue;
    asked.push(practised);
    declined = decline(declined, practised);
    expect(mayOffer(declined, practised)).toBe(false);
  }
  expect(asked).toEqual([1, 3, 8]);
});

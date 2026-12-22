import { addAnswers, type Days } from "../core/days.ts";
import { DAYS_KEY, isDays, load, save } from "./store.ts";

/** Remembers that the visitor has answered something today. */
export const countAnswers = (count = 1) => {
  if (count > 0) save(DAYS_KEY, addAnswers(load<Days>(DAYS_KEY, {}, isDays), Date.now(), count));
};

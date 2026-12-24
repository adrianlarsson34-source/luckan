import { duration } from "../core/days.ts";

const DATES = new Intl.DateTimeFormat("sv-SE", { day: "numeric", month: "short" });

/** A number with a space between the thousands. */
export const number = (value: number) => value.toLocaleString("sv-SE");

/** The middle of a day, so that a change of clocks does not move it to the day beside. */
export const noon = (day: string) => new Date(`${day}T12:00`).getTime();

/** The first and the last day of a stretch, such as "21–27 dec". */
export const datesText = (from: number, until: number) => DATES.formatRange(from, until).replaceAll(".", "");
export const weekText = (week: readonly string[]) => datesText(noon(week[0]!), noon(week.at(-1)!));

/** Hours and minutes with the units in small. */
export const Duration = ({ of }: { of: number }) => duration(of).map(([value, unit]) => <span key={unit}>{value}<small> {unit} </small></span>);

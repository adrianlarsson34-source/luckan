import { periodsOf } from "./visits.ts";

/** How many are shown at first, and how many there are to see. */
export const SHOWN = 5;
export const LISTED = 10;
export const LONGEST_NAME = 20;
export const LONGEST_REMARK = 1000;

export interface BoardRow { name: string; seconds: number }
export interface BoardAnswer {
  top: BoardRow[];
  /** The visitor, if they have joined. The place is null before they have practised this week. */
  me: (BoardRow & { place: number | null }) | null;
}

/** Nobody practises more than this in a day. */
const MOST_PER_DAY = 14 * 3600;

/** Seconds practised in the week that a Swedish day belongs to. The numbers come from the visitor's browser, so odd ones are left out. */
export function weekSeconds(days: unknown, today: string): number {
  if (typeof days !== "object" || days === null) return 0;
  const { week } = periodsOf(today);
  return Object.entries(days).reduce((sum, [day, seconds]) =>
    /^\d{4}-\d\d-\d\d$/.test(day) && day >= week && day <= today && typeof seconds === "number" && seconds > 0
      ? sum + Math.min(Math.round(seconds), MOST_PER_DAY) : sum, 0);
}

/** Two devices and a clock that is a little wrong can give this much more than the time that has passed. */
const SLACK = 15 * 60;
/** The time on the board can't grow faster than the clock. `since` is when it was last changed, or when the week began. */
export const believable = (claimed: number, before: number, since: number, now: number) =>
  Math.max(before, Math.min(claimed, before + Math.max(0, Math.round((now - since) / 1000)) + SLACK));

/** Parts of words that don't belong on a page for everyone. Digits that look like letters are read as letters. */
const RUDE = ["fitta", "kuk", "hora", "knull", "neger", "nigg", "blatte", "bög", "fuck", "cunt", "bitch", "nazi", "hitler", "porr", "våldt", "rape", "svartskalle", "luder", "runk", "idiot", "mongo", "admin", "luckan", "axiom"];
const LOOKALIKES: Record<string, string> = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t" };

/** The board is not for telling others where to call or what to visit. */
const PHONE = /\d{6}/;
const ADDRESS = /www|https?|\.(?:se|nu|com|net|org|io|me|gg|ru|tv|app|dev|link|xyz|shop|online|site|info|eu|fi|no|dk)(?![\p{L}\d])/iu;

/** The name as it is shown, or null if it can't be used. */
export function tidyName(name: unknown): string | null {
  if (typeof name !== "string") return null;
  const tidy = name.normalize("NFC").replace(/\s+/g, " ").trim();
  if (tidy.length < 2 || tidy.length > LONGEST_NAME || !/^[\p{Script=Latin}\d][\p{Script=Latin}\d _.-]*$/u.test(tidy)) return null;
  const plain = tidy.toLowerCase().replace(/[013457]/g, (sign) => LOOKALIKES[sign]!).replace(/[ _.-]/g, "");
  return RUDE.some((word) => plain.includes(word)) || PHONE.test(tidy.replace(/[ _.-]/g, "")) || ADDRESS.test(tidy) ? null : tidy;
}

/** A remark and where on the site it was written, or null if it is empty. */
export function tidyRemark(body: unknown): { text: string; page: string } | null {
  const { text, page } = (body ?? {}) as { text?: unknown; page?: unknown };
  if (typeof text !== "string" || !text.trim()) return null;
  return { text: text.trim().slice(0, LONGEST_REMARK), page: typeof page === "string" ? page.slice(0, 400) : "" };
}

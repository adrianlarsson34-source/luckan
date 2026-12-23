/** What a reminder says, by default to practise every day. */
export interface Reminder {
  /** The first day and time, where the visitor is. */
  from: Date;
  /** The last day, such as "2027-04-10". Empty for no end, null for a single day. */
  until: string | null;
  address: string;
  title?: string;
  text?: string;
}

const TITLE = "Öva till högskoleprovet";
const TEXT = "Tio minuter räcker långt.";
const MINUTES = 10;

const two = (value: number) => String(value).padStart(2, "0");
/** A time without a time zone, so that seven o'clock is seven o'clock also in summer. */
const stamp = (date: Date) => `${date.getFullYear()}${two(date.getMonth() + 1)}${two(date.getDate())}T${two(date.getHours())}${two(date.getMinutes())}00`;
const rule = (until: string) => `RRULE:FREQ=DAILY${until && `;UNTIL=${until.replaceAll("-", "")}T235959`}`;
const end = (from: Date) => new Date(from.getTime() + MINUTES * 60_000);

/** The next time a clock shows an hour such as "19:00". */
export function nextAt(clock: string, now: number): Date {
  const [hour, minute] = clock.split(":").map(Number) as [number, number];
  const next = new Date(now);
  next.setHours(hour, minute, 0, 0);
  if (next.getTime() <= now) next.setDate(next.getDate() + 1);
  return next;
}

/** A calendar file, which every phone and computer can open. */
export function calendarFile({ from, until, address, title = TITLE, text = TEXT }: Reminder, now: number): string {
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Luckan//Paminnelse//SV", "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT", `UID:${now}@luckan`, `DTSTAMP:${new Date(now).toISOString().replace(/[-:]|\.\d+/g, "")}`,
    `DTSTART:${stamp(from)}`, `DTEND:${stamp(end(from))}`, ...(until === null ? [] : [rule(until)]),
    `SUMMARY:${title}`, `DESCRIPTION:${text} ${address}`, `URL:${address}`, "TRANSP:TRANSPARENT",
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${title}`, "TRIGGER:PT0M", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR", "",
  ].join("\r\n");
}

/** The same in Google's calendar, for phones where a file is awkward to open. */
export function googleLink({ from, until, address }: Reminder & { until: string }): string {
  const fields = { action: "TEMPLATE", text: TITLE, details: `${TEXT} ${address}`, dates: `${stamp(from)}/${stamp(end(from))}`, recur: rule(until) };
  return `https://calendar.google.com/calendar/render?${new URLSearchParams(fields)}`;
}

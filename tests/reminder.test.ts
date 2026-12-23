import { describe, expect, it } from "vitest";
import { calendarFile, googleLink, nextAt } from "../src/core/reminder.ts";

describe("a daily reminder", () => {
  const now = new Date(2026, 11, 23, 18, 30).getTime();
  it("starts today, or tomorrow if the time has passed", () => {
    expect(nextAt("19:00", now)).toEqual(new Date(2026, 11, 23, 19));
    expect(nextAt("07:00", now)).toEqual(new Date(2026, 11, 24, 7));
  });
  it("becomes a calendar file that ends with the exam", () => {
    const reminder = { from: nextAt("19:00", now), until: "2027-04-10", address: "https://example.org/" };
    const file = calendarFile(reminder, now);
    expect(file).toContain("DTSTART:20261223T190000\r\nDTEND:20261223T191000\r\nRRULE:FREQ=DAILY;UNTIL=20270410T235959\r\n");
    expect(file).toMatch(/DTSTAMP:\d{8}T\d{6}Z\r\n/);
    expect(file.split("\r\n").every((line) => new TextEncoder().encode(line).length <= 75)).toBe(true);
    expect(calendarFile({ ...reminder, until: "" }, now)).toContain("RRULE:FREQ=DAILY\r\n");
    expect(new URL(googleLink(reminder)).searchParams.get("recur")).toBe("RRULE:FREQ=DAILY;UNTIL=20270410T235959");
  });
});

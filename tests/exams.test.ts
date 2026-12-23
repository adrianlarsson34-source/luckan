import { describe, expect, it } from "vitest";
import { daysLeft, midnight } from "../src/core/exams.ts";
import { calendarFile } from "../src/core/reminder.ts";

const at = (day: string, hour = 12) => midnight(day) + hour * 3_600_000;

describe("a reminder in the calendar", () => {
  it("can be for a single day", () => {
    const file = calendarFile({ from: new Date(2027, 0, 7, 9), until: null, address: "https://example.org/", title: "Anmäl dig till högskoleprovet", text: "Sista dagen är den 14 januari." }, 0);
    expect(file).not.toContain("RRULE");
    expect(file).toContain("DTSTART:20270107T090000");
    expect(file).toContain("SUMMARY:Anmäl dig till högskoleprovet");
  });
});

it("says one day, not one days", () => {
  expect(daysLeft(midnight("2027-04-10"), at("2027-04-09")).text).toBe("dag till provet");
  expect(daysLeft(midnight("2027-04-10"), at("2027-04-08"))).toEqual({ days: 2, text: "dagar till provet" });
});

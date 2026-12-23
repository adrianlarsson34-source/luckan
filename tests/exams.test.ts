import { describe, expect, it } from "vitest";
import { daysLeft, midnight, signUp } from "../src/core/exams.ts";
import { calendarFile } from "../src/core/reminder.ts";

const at = (day: string, hour = 12) => midnight(day) + hour * 3_600_000;

describe("signing up for the exam", () => {
  it("is mentioned three weeks ahead and until the last day is over", () => {
    expect(signUp(at("2026-12-16"))).toBeNull();
    expect(signUp(at("2026-12-23"))).toMatchObject({ day: "2027-04-10", open: false });
    expect(signUp(at("2027-01-07", 0))).toMatchObject({ open: true, last: false });
    expect(signUp(at("2027-01-14", 23))).toMatchObject({ open: true, last: true });
    expect(signUp(at("2027-01-15", 0))).toBeNull();
    expect(signUp(at("2027-08-20"))).toMatchObject({ day: "2027-10-24", open: true });
  });
  it("has a reminder for a single day", () => {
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

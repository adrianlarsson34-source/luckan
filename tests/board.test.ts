import { describe, expect, it } from "vitest";
import { believable, tidyName, tidyRemark, weekSeconds } from "../src/core/board.ts";

describe("the board", () => {
  it("counts only this week, from Monday", () => {
    const days = { "2026-12-20": 5000, "2026-12-21": 600, "2026-12-23": 900, "2026-12-24": 700, skräp: 1 };
    expect(weekSeconds(days, "2026-12-23")).toBe(1500);
    expect(weekSeconds({ "2026-12-23": 1e9, "2026-12-22": -5 }, "2026-12-23")).toBe(14 * 3600);
    expect(weekSeconds("skräp", "2026-12-23")).toBe(0);
  });
  it("does not let the time grow faster than the clock", () => {
    expect(believable(4000, 1000, 0, 3600_000)).toBe(4000);
    expect(believable(90_000, 1000, 0, 3600_000)).toBe(1000 + 3600 + 900);
    expect(believable(500, 1000, 0, 3600_000)).toBe(1000);
  });
  it("refuses names that are rude, empty or not letters", () => {
    expect(tidyName("  Lina   04 ")).toBe("Lina 04");
    expect(tidyName("Åsa_ö")).toBe("Åsa_ö");
    for (const name of ["a", "x".repeat(21), "F1TTA", "h i t l e r", "<b>hej</b>", "🙂🙂", null, 7]) expect(tidyName(name)).toBeNull();
  });
  it("refuses telephone numbers and addresses, but not ordinary names", () => {
    for (const name of ["0701234567", "070-123 45 67", "www spel", "Spela.se", "x.com nu"]) expect(tidyName(name)).toBeNull();
    for (const name of ["J.Seger", "Anna 2026", "St.Olof", "Ord-nörden"]) expect(tidyName(name)).toBe(name);
  });
  it("cuts long remarks and leaves out empty ones", () => {
    expect(tidyRemark({ text: "  " })).toBeNull();
    expect(tidyRemark({ text: "x".repeat(5000), page: 3 })).toEqual({ text: "x".repeat(1000), page: "" });
  });
});

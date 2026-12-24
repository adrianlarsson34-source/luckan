import { expect, it } from "vitest";
import { standing } from "../src/core/history.ts";
import { phaseOf } from "../src/ui/Plan.tsx";

it("goes from new words to whole exams and then rest", () => {
  expect([15, 8, 7, 3, 2, 1, 0].map((left) => phaseOf(left, 10).name)).toEqual(["Bygg grunden", "Bygg grunden", "Öva på tid", "Öva på tid", "Hela prov", "Hela prov", "Ta det lugnt"]);
  expect(phaseOf(5, 20).steps[0]!.text).toBe("Öva 20 nya ord om dagen");
});

it("finds how things stood on a day without answers", () => {
  const counts = (right: number) => ({ ord: [right, 20], las: [0, 0], mek: [0, 0], elf: [0, 0] }) as never;
  const history = { "2026-12-01": counts(5), "2026-12-10": counts(9) };
  expect(standing(history, "2026-12-07")!.ord[0]).toBe(5);
  expect(standing(history, "2026-11-30")).toBeUndefined();
});

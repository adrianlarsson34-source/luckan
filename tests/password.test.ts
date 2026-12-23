import { expect, it } from "vitest";
import { problemWith } from "../src/core/password.ts";

it("wants a new password to be long and hard to guess", () => {
  for (const password of ["kort", "123456789012", "aaaaaaaaaaaa", "lösenord1234", "Password12345", "luckanluckan", "lina.lina.lina"]) expect(problemWith(password, "Lina")).not.toBeNull();
  for (const password of ["blå cykel regn", "Kx7#pQ2!vMz9", "tre små grisar åt", "k".repeat(3) + "orvgatan mössa"]) expect(problemWith(password, "Lina")).toBeNull();
});

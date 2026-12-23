/** Length protects better than odd signs, and is easier to remember. Those who already have a shorter one can go on using it. */
export const SHORTEST = 12;

/** Beginnings of what most people who guess try first. */
const COMMON = ["123456", "abcdef", "qwerty", "asdfgh", "password", "lösenord", "losenord", "hogskoleprov", "högskoleprov", "luckan"];

/** What is wrong with a new password, or null. */
export function problemWith(password: string, name: string): string | null {
  const plain = password.normalize("NFC").toLowerCase();
  const own = name.trim().normalize("NFC").toLowerCase();
  if (plain.length < SHORTEST) return `Lösenordet behöver minst ${SHORTEST} tecken.`;
  // What is left when the easy part is gone has to be something by itself.
  const rest = [own, ...COMMON].filter(Boolean).reduce((left, easy) => left.replaceAll(easy, ""), plain);
  if (rest.length < 6 || new Set(plain).size < 5 || /^\d+$/.test(plain)) return "Det lösenordet är lätt att gissa. Ta till exempel tre eller fyra ord efter varandra.";
  return null;
}

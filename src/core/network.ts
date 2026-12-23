/**
 * The part of an address that belongs to one connection. With IPv6 a single home has billions of addresses,
 * so only the first four of the eight groups say who it is.
 */
export function networkOf(address: string): string {
  if (!address.includes(":") || address.includes(".")) return address;
  const [before = "", after] = address.toLowerCase().split("::");
  const groups = before ? before.split(":") : [];
  if (after !== undefined) {
    const rest = after ? after.split(":") : [];
    groups.push(...Array<string>(Math.max(0, 8 - groups.length - rest.length)).fill("0"), ...rest);
  }
  return groups.slice(0, 4).map((group) => group.replace(/^0+(?=.)/, "")).join(":");
}

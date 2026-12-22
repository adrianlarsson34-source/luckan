/** Other words with the same meaning. Only for places where the answer is already shown. */
export function Synonyms({ of: words }: { of: string[] | undefined }) {
  return words && <span className="synonyms"><small>{words.length === 1 ? "Synonym" : "Synonymer"}</small> {words.join(", ")}</span>;
}

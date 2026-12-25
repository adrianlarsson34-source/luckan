/** Other words with the same meaning. Only for places where the answer is already shown. */
export function Synonyms({ of: words }: { of: string[] | undefined }) {
  return words && <span className="synonyms"><small>{words.length === 1 ? "Synonym" : "Synonymer"}</small> {words.join(", ")}</span>;
}

/** What else the word can mean, in small below the meaning to remember. */
export function Also({ of: meanings }: { of: string[] | undefined }) {
  return meanings && <span className="also"><small>Kan också betyda</small>{meanings.map((meaning) => <span key={meaning}>{meaning}</span>)}</span>;
}

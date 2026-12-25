/** A row of buttons where several can be chosen, but at least one. */
export function Chips<T extends string>({ label, options, chosen, set }: { label: string; options: readonly { id: T; name: string }[]; chosen: T[]; set(chosen: T[]): void }) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {options.map(({ id, name }) => (
        <button key={id} type="button" aria-pressed={chosen.includes(id)} disabled={chosen.length === 1 && chosen[0] === id} onClick={() => set(chosen.includes(id) ? chosen.filter((other) => other !== id) : [...chosen, id])}>{name}</button>
      ))}
    </div>
  );
}

/** One choice among a few, as a row of buttons. */
export function Choose<T extends string | number>({ label, options, chosen, onChoose }: { label: string; options: { id: T; name: string }[]; chosen: NoInfer<T>; onChoose(id: NoInfer<T>): void }) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {options.map(({ id, name }) => <button key={id} type="button" aria-pressed={id === chosen} onClick={() => onChoose(id)}>{name}</button>)}
    </div>
  );
}

import { useEffect, useRef, useState } from "react";

/** A click this soon after the button has appeared or changed was meant for what was there before. */
const SLIP = 400;

/** A button that asks once more before something that cannot be undone. */
export function Confirm({ className, label, sure, question, keep, needed = true, onConfirm }: {
  className: string;
  label: string;
  /** What the button says once it has asked. */
  sure: string;
  /** Shown together with the changed button. */
  question?: string;
  /** Label of a second button that takes the question back. */
  keep?: string;
  /** False when there is nothing to ask about. */
  needed?: boolean;
  onConfirm(): void;
}) {
  const [asked, setAsked] = useState(false);
  const changedAt = useRef(0);
  useEffect(() => {
    changedAt.current = performance.now();
  }, [asked]);
  // A yes only counts for the question that was asked.
  useEffect(() => setAsked(false), [question]);

  const press = () => {
    if (performance.now() - changedAt.current < SLIP) return;
    if (needed && !asked) return setAsked(true);
    setAsked(false);
    onConfirm();
  };
  const asking = needed && asked;
  return (
    <>
      {asking && question && <p role="alert">{question}</p>}
      <button type="button" className={className} onClick={press}>{asking ? sure : label}</button>
      {asking && keep && <button type="button" className="main" onClick={() => setAsked(false)}>{keep}</button>}
    </>
  );
}

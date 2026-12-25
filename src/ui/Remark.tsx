import { useEffect, useState, type FormEvent } from "react";
import { LONGEST_REMARK } from "../core/board.ts";
import { ask, SYNC } from "./sync.ts";
import { pageName } from "./tips.ts";

const ASK = "Hittat ett fel eller har ett tips?";
const TOLD = "luckan-remark";

/** The same question between the buttons of an exercise. It opens the form below. On a phone the line below is shown instead. */
export const RemarkHere = () => SYNC && <button type="button" className="plain remark-here" onClick={() => dispatchEvent(new Event(TOLD))}>{ASK}</button>;

/** Under every exercise: a place to tell about an error or an idea. The words can be changed for other uses. */
export function Remark({ open: opener = ASK, label = "Vad är fel, eller vad kan bli bättre?", note = "Vi ser vilken uppgift du har framme, men inte vem du är." }: { open?: string; label?: string; note?: string }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"write" | "sending" | "sent">("write");
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    const show = () => {
      setOpen(true);
      setStep((now) => (now === "sent" ? "write" : now));
      requestAnimationFrame(() => document.getElementById("remark")?.focus());
    };
    addEventListener(TOLD, show);
    return () => removeEventListener(TOLD, show);
  }, []);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = String(new FormData(event.currentTarget).get("remark"));
    setStep("sending");
    setProblem(null);
    const answer = await ask<object>("remark", { text, page: pageName() });
    if ("error" in answer) {
      setStep("write");
      setProblem(answer.error === "full" ? "Du har skickat många i dag. Försök igen i morgon." : "Det gick inte att skicka just nu. Försök igen om en stund.");
    } else setStep("sent");
  };
  if (!open) return <p className="remark"><button type="button" className="plain" onClick={() => { setOpen(true); setStep("write"); }}>{opener}</button></p>;
  if (step === "sent") return <p className="remark" role="status">Tack! Vi läser allt som kommer in. <button type="button" className="plain" onClick={() => setOpen(false)}>Stäng</button></p>;
  return (
    // Keys pressed here must not answer the question above.
    <form className="remark" onSubmit={submit} onKeyDown={(event) => event.stopPropagation()}>
      <label htmlFor="remark">{label}</label>
      <textarea id="remark" name="remark" rows={3} maxLength={LONGEST_REMARK} required autoFocus />
      <p>{note}</p>
      <div>
        <button type="submit" className="main" disabled={step === "sending"}>{step === "sending" ? "Skickar" : "Skicka"}</button>
        <button type="button" className="quiet" onClick={() => setOpen(false)}>Avbryt</button>
      </div>
      {problem && <p role="alert">{problem}</p>}
    </form>
  );
}

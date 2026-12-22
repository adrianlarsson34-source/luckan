import { useEffect, useRef, useState } from "react";
import { missedWith, optionWith } from "../core/missed.ts";
import type { MekItem } from "../core/types.ts";
import { Passage } from "./Question.tsx";
import type { Progress } from "./store.ts";

/** A button that shows the sentence where the visitor missed the word. Nothing if the word has not been missed in a question. */
export function Missed({ word, items, answers, short = false }: { word: string; items: readonly MekItem[]; answers: Progress["answers"]; short?: boolean }) {
  const [open, setOpen] = useState(false);
  const item = missedWith(word, items, answers);
  if (!item) return null;
  return (
    <>
      <button type="button" className="missed" onClick={() => setOpen(true)} aria-label={`Visa meningen där du missade ${word}`}>{short ? "Visa meningen" : "Visa meningen du missade"}</button>
      {open && <Sentence word={word} item={item} close={() => setOpen(false)} />}
    </>
  );
}

function Sentence({ word, item, close }: { word: string; item: MekItem; close(): void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current!.showModal(), []);
  const at = optionWith(word, item);
  const { words, why } = item.options[at]!;
  return (
    <dialog ref={dialog} className="queue sentence" aria-label={`Meningen med ${word}`} onClose={close} onClick={(event) => event.target === dialog.current && close()}>
      <div>
        <header>
          <h2>{word}</h2>
          <button type="button" className="quiet" onClick={close}>Stäng</button>
        </header>
        <Passage item={item} pick={null} revealed />
        <p><b>{words.join(" – ")}</b> {at === item.answer ? "är rätt svar." : "var ett av de andra förslagen."} {why}</p>
      </div>
    </dialog>
  );
}

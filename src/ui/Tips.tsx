import { useEffect, useRef, useState } from "react";
import { TIPS_KEY } from "./tips.ts";
import "./tips.css";

/** A remark about the site and where on the site it belongs. */
interface Tip {
  text: string;
  page: string;
  place: string;
  words: string;
  screen: string;
  at: string;
}
interface Target { box: DOMRect | null; place: string; words: string }

const LIST_KEY = "luckan-tips";
const BUILD = (import.meta.env.VITE_BUILD as string) || "förhandsvisning";
const WHOLE: Target = { box: null, place: "hela sidan", words: "" };

const read = (): Tip[] => {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(LIST_KEY) ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};
const short = (text: string, length: number) => {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > length ? `${clean.slice(0, length)}…` : clean;
};
const nameOf = (element: Element) => [element.tagName.toLowerCase(), ...element.classList].join(".");

function targetAt(x: number, y: number): Target {
  const element = document.elementsFromPoint(x, y).find((found) => !found.closest(".tips"));
  if (!element || element === document.documentElement || element === document.body) return WHOLE;
  const path: string[] = [];
  for (let at: Element | null = element; at && at.id !== "root" && path.length < 4; at = at.parentElement) path.unshift(nameOf(at));
  return { box: element.getBoundingClientRect(), place: path.join(" > "), words: short((element as HTMLElement).innerText ?? element.textContent ?? "", 140) };
}

/** Which page it is, and which question if there is one. */
function pageName() {
  const heading = document.querySelector("main h1")?.textContent ?? "";
  const question = document.querySelector<HTMLElement>("main .paper")?.innerText ?? "";
  return [location.hash || "#start", short(heading, 60), question && `uppgiften ”${short(question, 160)}”`].filter(Boolean).join(", ");
}

const asText = (tips: Tip[]) =>
  [`Tips om sidan (${tips.length} st)`, ...tips.map(({ text, page, place, words, screen, at }, i) =>
    `${i + 1}. ${text}\nSida: ${page}\nPlats: ${words ? `”${words}” ` : ""}(${place})\n${screen}, ${at}`)].join("\n\n");

/** Remarks from the owner of the site: point at something, write what you think, copy everything in one go. */
export function Tips({ close }: { close(): void }) {
  const [tips, setTips] = useState(read);
  const [step, setStep] = useState<"rest" | "point" | "write" | "list">("rest");
  const [target, setTarget] = useState<Target>(WHOLE);
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const [copied, setCopied] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (step === "write") field.current?.focus({ preventScroll: true });
  }, [step]);
  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(""), 4000);
    return () => clearTimeout(timer);
  }, [note]);

  const keep = (list: Tip[]) => {
    setTips(list);
    try {
      localStorage.setItem(LIST_KEY, JSON.stringify(list));
    } catch {
      setNote("Tipset kunde inte sparas. Kopiera det innan du lämnar sidan.");
    }
  };
  const point = (at: Target) => {
    setTarget(at);
    setStep("write");
  };
  const saveTip = () => {
    if (!text.trim()) return;
    const { place, words } = target;
    setNote("Sparat.");
    keep([...tips, { text: text.trim(), page: pageName(), place, words, screen: `Skärm ${innerWidth} x ${innerHeight}, version ${BUILD}`, at: new Date().toLocaleString("sv-SE") }]);
    setText("");
    setStep("rest");
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(asText(tips));
      setCopied("done");
    } catch {
      setCopied("failed");
    }
  };
  const openList = () => {
    setCopied("");
    setStep("list");
  };

  return (
    // Keys pressed here must not answer the question behind.
    <div className="tips" onKeyDown={(event) => {
      event.stopPropagation();
      if (event.key === "Escape") setStep("rest");
    }}>
      {step === "rest" && (
        <button type="button" className="tips-bubble" onClick={() => (tips.length ? openList() : setStep("point"))} aria-label={`Lämna ett tips. ${tips.length} sparade.`}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-8l-5 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="currentColor" /></svg>
          {tips.length > 0 && <b>{tips.length}</b>}
        </button>
      )}
      {note && step === "rest" && <p className="tips-note" role="status">{note}</p>}

      {step === "point" && (
        <>
          <div className="tips-cover" onClick={(event) => point(targetAt(event.clientX, event.clientY))} />
          <div className="tips-bar">
            <p>Tryck på det du menar.</p>
            <button type="button" onClick={() => point(WHOLE)}>Hela sidan</button>
            <button type="button" onClick={() => setStep("rest")}>Avbryt</button>
          </div>
        </>
      )}

      {step === "write" && (
        <>
          {target.box && <i className="tips-frame" style={{ left: target.box.left - 4, top: target.box.top - 4, width: target.box.width + 8, height: target.box.height + 8 }} />}
          <form className={target.box && target.box.top > innerHeight / 2 ? "tips-panel up" : "tips-panel"} onSubmit={(event) => {
            event.preventDefault();
            saveTip();
          }}>
            <label htmlFor="tip">{target.words ? `Om ”${short(target.words, 60)}”` : target.box ? "Om det markerade" : "Om hela sidan"}</label>
            <textarea id="tip" ref={field} rows={4} value={text} onChange={(event) => setText(event.target.value)} placeholder="Skriv eller prata in ditt tips" />
            <div>
              <button type="submit" className="tips-main" disabled={!text.trim()}>Spara tipset</button>
              <button type="button" onClick={() => setStep("point")}>Peka om</button>
              <button type="button" onClick={() => setStep("rest")}>Avbryt</button>
            </div>
          </form>
        </>
      )}

      {step === "list" && (
        <section className="tips-panel" aria-label="Dina tips">
          <div>
            <button type="button" className="tips-main" onClick={() => setStep("point")}>Nytt tips</button>
            <button type="button" onClick={() => setStep("rest")}>Stäng</button>
          </div>
          {tips.length > 0 && (
            <>
              <ol>
                {tips.map((tip, i) => (
                  <li key={`${tip.at} ${i}`}>
                    <p>{tip.text}<small>{tip.words ? `”${short(tip.words, 50)}”` : tip.page.split(",")[0]}</small></p>
                    <button type="button" aria-label={`Ta bort tips ${i + 1}`} onClick={() => keep(tips.toSpliced(i, 1))}>Ta bort</button>
                  </li>
                ))}
              </ol>
              <div>
                <button type="button" className="tips-main" onClick={copy}>Kopiera alla</button>
                {copied === "done" && <button type="button" onClick={() => { keep([]); setStep("rest"); }}>Töm listan</button>}
              </div>
              {copied === "done" && <p role="status">Kopierat. Klistra in det i chatten.</p>}
              {copied === "failed" && <textarea aria-label="Markera och kopiera" readOnly rows={5} value={asText(tips)} onFocus={(event) => event.target.select()} />}
            </>
          )}
          <button type="button" className="tips-off" onClick={() => { localStorage.removeItem(TIPS_KEY); close(); }}>Ta bort bubblan från den här enheten</button>
        </section>
      )}
    </div>
  );
}

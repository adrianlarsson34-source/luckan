import type { ReactNode } from "react";
import { ADAPTED } from "../core/adapt.ts";
import { Choose } from "./Choose.tsx";
import type { Filter } from "./store.ts";

/** How much time there is, compared with the exam. Zero means no clock. */
export const PACES = [{ id: 1, name: "Som på provet" }, { id: 1.5, name: "Halva tiden till" }, { id: 0, name: "Ingen klocka" }];
export const COUNT = 10;

export const Choice = ({ name, children }: { name: string; children: ReactNode }) => <div className="choice"><h2>{name}</h2>{children}</div>;

/** Everything the visitor may choose before a round of MEK starts. */
export function Setup({ filter, set, found, missed, timed = false, start }: {
  filter: Filter;
  set(filter: Filter): void;
  /** How many questions fit the choices. */
  found: number;
  /** How many questions were wrong last time. */
  missed: number;
  timed?: boolean;
  start(): void;
}) {
  const { gaps, level, count = COUNT, missed: onlyMissed = false, pace = 1 } = filter;
  const size = Math.min(count, found);
  return (
    <div className="setup">
      <Choice name="Antal uppgifter">
        <Choose label="Antal uppgifter" options={[5, 10, 20, 30].map((id) => ({ id, name: String(id) }))} chosen={count} onChoose={(id) => set({ ...filter, count: id })} />
      </Choice>
      <Choice name="Svårighet">
        <Choose label="Svårighet" options={["Blandat", "Lätt", "Medel", "Svår", "Anpassa efter mig"].map((name, id) => ({ id, name }))} chosen={level} onChoose={(id) => set({ ...filter, level: id })} />
        {level === ADAPTED && <p className="hint">{timed ? "Uppgifterna väljs efter hur det har gått för dig hittills." : "Svarar du rätt väljs svårare uppgifter. Svarar du fel väljs lättare."}</p>}
      </Choice>
      <Choice name="Luckor per uppgift">
        <Choose label="Luckor per uppgift" options={[timed ? "Som på provet" : "Blandat", "En", "Två", "Tre"].map((name, id) => ({ id, name }))} chosen={gaps} onChoose={(id) => set({ ...filter, gaps: id })} />
      </Choice>
      {timed && (
        <Choice name="Tid">
          <Choose label="Tid" options={PACES} chosen={pace} onChoose={(id) => set({ ...filter, pace: id })} />
        </Choice>
      )}
      {(missed > 0 || onlyMissed) && (
        <Choice name="Vilka uppgifter">
          <Choose label="Vilka uppgifter" options={[{ id: "nya", name: "Nya först" }, { id: "missade", name: "Bara de jag missat" }]} chosen={onlyMissed ? "missade" : "nya"} onChoose={(id) => set({ ...filter, missed: id === "missade" })} />
        </Choice>
      )}
      <div className="begin">
        <button type="button" className="main" disabled={!size} onClick={start}>Börja</button>
        <p role="status">
          {!size ? "Det finns inga sådana uppgifter. Ändra ett av valen." : `${size === 1 ? "1 uppgift" : `${size} uppgifter`}${timed ? (pace ? ` på ${minutesText(size * 48 * pace)}` : " utan klocka") : ""}.${size < count ? " Fler finns inte med de valen." : ""}`}
        </p>
      </div>
    </div>
  );
}

export const minutesText = (seconds: number) => {
  const [minutes, rest] = [Math.floor(seconds / 60), Math.round(seconds % 60)];
  return `${minutes} ${minutes === 1 ? "minut" : "minuter"}${rest ? ` och ${rest} sekunder` : ""}`;
};

import type { ReactNode } from "react";
import { ADAPTED } from "../core/adapt.ts";
import { Choose } from "./Choose.tsx";
import { TimeChoice, useTime } from "./Pace.tsx";
import type { Filter } from "./store.ts";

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
  const { gaps, level, count = COUNT, missed: onlyMissed = false } = filter;
  const { times } = useTime();
  const off = filter.pace === 0;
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
      <Choice name="Tid">
        <TimeChoice {...(timed && { off, setOff: (none: boolean) => set({ ...filter, pace: none ? 0 : 1 }) })} />
      </Choice>
      {(missed > 0 || onlyMissed) && (
        <Choice name="Vilka uppgifter">
          <Choose label="Vilka uppgifter" options={[{ id: "nya", name: "Nya först" }, { id: "missade", name: "Bara de jag missat" }]} chosen={onlyMissed ? "missade" : "nya"} onChoose={(id) => set({ ...filter, missed: id === "missade" })} />
        </Choice>
      )}
      <div className="begin">
        <button type="button" className="main" disabled={!size} onClick={start}>Börja</button>
        <p role="status">
          {!size ? "Det finns inga sådana uppgifter. Ändra ett av valen." : `${size === 1 ? "1 uppgift" : `${size} uppgifter`}${timed ? (!off ? ` på ${minutesText(size * 48 * times)}` : " utan klocka") : ""}.${size < count ? " Fler finns inte med de valen." : ""}`}
        </p>
      </div>
    </div>
  );
}

export const minutesText = (seconds: number) => {
  const [minutes, rest] = [Math.floor(seconds / 60), Math.round(seconds % 60)];
  return `${minutes} ${minutes === 1 ? "minut" : "minuter"}${rest ? ` och ${rest} sekunder` : ""}`;
};

import { EXTENDED } from "../core/provpass.ts";
import { Choose } from "./Choose.tsx";
import { useStored } from "./store.ts";

/** Stays in the browser and is never sent to the server, since it may say something about the visitor's health. */
export const EXTENDED_KEY = "luckan.forlangd-tid";

/** How much time the visitor wants, compared with the ordinary exam. The choice holds for the whole site. */
export function useTime() {
  const [extended, setExtended] = useStored(EXTENDED_KEY, false);
  return { extended, setExtended, times: extended ? EXTENDED : 1 };
}

/** The choice of time before an exercise. Tests can also be done without a clock. */
export function TimeChoice({ off = false, setOff }: { off?: boolean; setOff?(off: boolean): void }) {
  const { extended, setExtended } = useTime();
  return (
    <>
      <Choose
        label="Tid"
        options={[{ id: "prov", name: "Som på provet" }, { id: "extra", name: "Förlängd tid" }, ...(setOff ? [{ id: "ingen", name: "Ingen klocka" }] : [])]}
        chosen={off ? "ingen" : extended ? "extra" : "prov"}
        onChoose={(id) => {
          setOff?.(id === "ingen");
          if (id !== "ingen") setExtended(id === "extra");
        }}
      />
      {extended && !off && <p className="hint">80 minuter i stället för 55 per provpass. Den tiden får man på det anpassade provet, till exempel vid dyslexi. Valet gäller på hela sidan och sparas bara i din webbläsare.</p>}
    </>
  );
}

import { useEffect } from "react";
import "./looks.css";
import { useStored } from "./store.ts";

const LOOKS = [
  { id: "", name: "Nu", colours: "#2338d8 50%, #ffd83d 50%" },
  { id: "mjuk", name: "Mjuk", colours: "#3b4c94 50%, #f3d97c 50%" },
  { id: "skog", name: "Skog", colours: "#1f4d40 50%, #f0c36d 50%" },
  { id: "papper", name: "Papper", colours: "#ebe5d8 50%, #f28c6a 50%" },
  { id: "hav", name: "Hav", colours: "#0f5663 50%, #ffc98a 50%" },
  { id: "tegel", name: "Tegel", colours: "#9a3f2b 50%, #f5cf8e 50%" },
  { id: "natt", name: "Natt", colours: "#191c26 50%, #c9e265 50%" },
  { id: "himmel", name: "Himmel", colours: "#d6e5f4 50%, #ffa65c 50%" },
  { id: "salvia", name: "Salvia", colours: "#d8e2d0 50%, #eeae4e 50%" },
  { id: "lavendel", name: "Lavendel", colours: "#dfdaf2 50%, #ffc95e 50%" },
  { id: "plommon", name: "Plommon", colours: "#56304f 50%, #f3b79f 50%" },
];

/** Lets the owner compare colours on the real pages. Only part of the private preview. */
export function Looks() {
  const [look, setLook] = useStored("luckan.look", "");
  useEffect(() => {
    if (look) document.documentElement.dataset.look = look;
    else delete document.documentElement.dataset.look;
  }, [look]);
  return (
    <div className="looks" role="group" aria-label="Färger">
      {LOOKS.map(({ id, name, colours }) => (
        <button key={id} type="button" aria-pressed={look === id} onClick={() => setLook(id)}>
          <i style={{ background: `linear-gradient(90deg, ${colours})` }} />{name}
        </button>
      ))}
    </div>
  );
}

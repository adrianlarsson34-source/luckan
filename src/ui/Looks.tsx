import { useEffect } from "react";
import "./looks.css";
import { useStored } from "./store.ts";

const LOOKS = [
  { id: "skog", name: "Skog", colours: "#1f4d40 50%, #f0c36d 50%" },
  { id: "mossa", name: "Mossa", colours: "#4a5a32 50%, #f0d28c 50%" },
  { id: "gran", name: "Gran", colours: "#16382f 50%, #eba27c 50%" },
  { id: "smaragd", name: "Smaragd", colours: "#0f6b4f 50%, #ffd98f 50%" },
  { id: "eukalyptus", name: "Eukalyptus", colours: "#47705f 50%, #fbdca4 50%" },
  { id: "björk", name: "Björk", colours: "#e4eadb 50%, #9cc487 50%" },
  { id: "fjäll", name: "Fjäll", colours: "#3d5266 50%, #f2c48d 50%" },
  { id: "kastanj", name: "Kastanj", colours: "#4d2f22 50%, #eebf7a 50%" },
  { id: "lingon", name: "Lingon", colours: "#7c1f2e 50%, #f4cfa6 50%" },
  { id: "sand", name: "Sand", colours: "#ebe0ca 50%, #86b598 50%" },
  { id: "skymning", name: "Skymning", colours: "#2a3358 50%, #f0a987 50%" },
];

/** Lets the owner compare colours on the real pages. Only part of the private preview. */
export function Looks() {
  const [look, setLook] = useStored("luckan.look", "skog", (saved) => LOOKS.some(({ id }) => id === saved));
  useEffect(() => {
    document.documentElement.dataset.look = look;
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

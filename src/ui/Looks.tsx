import { useEffect } from "react";
import "./looks.css";
import { useStored } from "./store.ts";

const LOOKS = [
  { id: "skog", name: "Skog", colours: "#1f4d40 50%, #f0c36d 50%" },
  { id: "skymning", name: "Skymning", colours: "#2a3358 50%, #f0a987 50%" },
  { id: "korall", name: "Korall", colours: "#c4452f 50%, #ffe08a 50%" },
  { id: "turkos", name: "Turkos", colours: "#0b7480 50%, #ffe27a 50%" },
  { id: "lila", name: "Lila", colours: "#5a3da6 50%, #ffc9dd 50%" },
  { id: "cerise", name: "Cerise", colours: "#ad1f5c 50%, #ffd9a0 50%" },
  { id: "svart", name: "Svart", colours: "#17181c 50%, #ff8f66 50%" },
  { id: "himmelsblå", name: "Himmelsblå", colours: "#2563c4 50%, #ffd2ae 50%" },
  { id: "rosa", name: "Rosa", colours: "#f9d5dc 50%, #ee8399 50%" },
  { id: "mint", name: "Mint", colours: "#c8ecdd 50%, #ff9c78 50%" },
  { id: "citron", name: "Citron", colours: "#fbe88a 50%, #79b8ea 50%" },
  { id: "is", name: "Is", colours: "#d3ebf5 50%, #f6c945 50%" },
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

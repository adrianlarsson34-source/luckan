import { backup } from "./store.ts";

/** Gives the visitor a file. */
export function download(text: string, name: string, type: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

/** Gives the visitor a file with everything they have saved. */
export const downloadCopy = () => download(backup(), "axiom.json", "application/json");

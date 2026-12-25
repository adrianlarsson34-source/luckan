import { SYNC } from "./sync.ts";

/** Every page, by its address after #, with its name in tabs and in the title of the window. */
export const VIEWS = { start: "Start", verbal: "Verbala delen", kvant: "Kvantitativa delen", rakna: "Öva", kvantpass: "Helt provpass", provpass: "Provpass", mek: "MEK", trana: "Öva", omgang: "Öva", prov: "MEK-pass", dagens: "Dagens lucka", skapa: "Skapa", ord: "Ord", ordkort: "Ordkort", ordtest: "Ordtest", ordlista: "Ordlista", ordled: "Ordled", ordpar: "Ordpar", lasa: "Läsförståelse", las: "Svenska", elf: "Engelska", engelska: "Engelska ord", helprov: "Helt provpass", fem: "Öva 5 minuter", tavla: "Utmana en kompis", topplista: "Topplista", framsteg: "Resultat", mal: "Mål", veckan: "Veckan", studietid: "Studietid", fel: "Dina fel", felomgang: "Dina fel", konto: "Konto", uppgifter: "Lös uppgifterna", tiden: "Tiden", plugga: "Plugga", provguide: "Provdagen", "sa-funkar": "Så funkar det", om: "Om", integritet: "Integritetspolicy", villkor: "Användarvillkor" } as const;
export type View = keyof typeof VIEWS;

/** The generator needs either our server or a host page that provides a model. */
export const CAN_CREATE = Boolean(import.meta.env.VITE_GENERATOR_API || window.claude?.use);
const OPEN_VIEWS = Object.entries(VIEWS).filter(([id]) => (id !== "skapa" || CAN_CREATE) && (!["topplista", "konto", "integritet", "villkor"].includes(id) || SYNC));
export const isOpen = (view: View) => OPEN_VIEWS.some(([id]) => id === view);

/** Pages in the same section share a row of tabs. The sections of the verbal part are together in the menu, see Menu.tsx. */
export const SECTIONS: { name: string; part?: "verbal"; first: View; pages: View[] }[] = [
  { name: "MEK", part: "verbal", first: "mek", pages: ["trana", "prov", "dagens", "skapa"] },
  { name: "Ord", part: "verbal", first: "ord", pages: ["ordkort", "ordtest", "ordlista", "ordled", "ordpar"] },
  { name: "Läsning", part: "verbal", first: "lasa", pages: ["las", "elf", "engelska"] },
  { name: "Tävla", first: "tavla", pages: ["tavla", "topplista"] },
  { name: "Statistik", first: "framsteg", pages: ["framsteg", "mal", "veckan", "studietid", "fel"] },
  { name: "Tips", first: "uppgifter", pages: ["uppgifter", "tiden", "plugga", "provguide"] },
];

/** Where the time counts as practice. */
export const PRACTISING: readonly View[] = ["omgang", "prov", "dagens", "ordkort", "ordtest", "ordpar", "ordled", "las", "elf", "engelska", "helprov", "fem", "provpass", "tavla", "felomgang", "rakna", "kvantpass"];
export const READING: readonly View[] = ["las", "elf"];
/** Changing between the pages of one of these should be calm, so there it happens at once. */
export const CALM: readonly (readonly View[])[] = [["framsteg", "mal", "veckan", "studietid", "fel"], ["uppgifter", "tiden", "plugga", "provguide"]];

/** The page in the address. What follows after a slash is for the page itself. */
export const viewFromHash = (): View => {
  const name = location.hash.slice(1).split("/")[0];
  return OPEN_VIEWS.some(([id]) => id === name) ? (name as View) : "start";
};

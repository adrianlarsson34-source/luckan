import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

/** The search text is only meant for the copy that is shown inside Claude. */
const withoutSearchText: Plugin = {
  name: "without-search-text",
  transformIndexHtml: (html) => html.replace(/\s*<meta name="claude:search"[^>]*>/, ""),
};

const BUILD = Date.now().toString(36);
/** Lets a tab that was left open find out that the site has changed. */
const version: Plugin = {
  name: "version",
  generateBundle() {
    this.emitFile({ type: "asset", fileName: "version.json", source: JSON.stringify({ build: BUILD }) });
  },
};

/** Writes the file that keeps a copy of the site for use without a connection. */
const offline: Plugin = {
  name: "offline",
  generateBundle(_, bundle) {
    const files = Object.values(bundle);
    const entry = files.find((file) => file.type === "chunk" && file.isEntry)!.fileName;
    // The owner's remarks are never shown to visitors.
    const kept = files.map(({ fileName }) => fileName).filter((name) => name.startsWith("assets/") && !/\/Tips-/.test(name));
    const source = readFileSync(new URL("src/sw.js", import.meta.url), "utf8")
      .replace("%BUILD%", BUILD).replace("%ENTRY%", entry).replace('"%FILES%"', [...kept, "icon.png", "manifest.webmanifest"].map((name) => JSON.stringify(`./${name}`)).join(", "));
    this.emitFile({ type: "asset", fileName: "sw.js", source });
  },
};

/** Words on the start page. */
const FRONT = ["tradera", "koncis", "drakonisk", "vederlägga", "godtycklig", "blidka", "nitisk", "avhängig", "sirlig", "försaka"];
/** How many words take turns as the word of the day. */
const DAILY = 120;
/** The start page needs ten words two numbers and the words of the day, so it does not have to wait for the whole list. */
const front: Plugin = {
  name: "front",
  resolveId: (id) => (id === "virtual:front" ? "\0front" : null),
  load(id) {
    if (id !== "\0front") return null;
    const path = new URL("src/data/words.json", import.meta.url).pathname;
    this.addWatchFile(path);
    const words: { word: string; meaning: string; example?: string; exam?: string; retired?: boolean }[] = JSON.parse(readFileSync(path, "utf8")).filter(({ retired }: { retired?: boolean }) => !retired);
    const cards = FRONT.map((name) => {
      const found = words.find(({ word }) => word === name);
      if (!found) throw new Error(`The start page needs the word "${name}".`);
      return { word: found.word, meaning: found.meaning, example: found.example };
    });
    // Short words from the latest exams, spread over the alphabet so that two days in a row are not alike.
    const recent = words.filter(({ word, example, exam }) => example && word.length <= 13 && !/[ .]/.test(word) && Number(exam?.slice(-4)) >= 2015);
    const step = Math.floor(recent.length / DAILY);
    const daily = Array.from({ length: DAILY }, (_, i) => recent[((i * 47) % DAILY) * step]!).map(({ word, meaning, example, exam }) => ({ word, meaning, example, exam }));
    return `export const daily = ${JSON.stringify(daily)}; export const total = ${words.length}; export const fromExams = ${words.filter(({ exam }) => exam).length}; export const cards = ${JSON.stringify(cards)};`;
  },
};

// `--mode single` bundles everything into one HTML file that can be opened or shared as is.
export default defineConfig(({ mode }) => ({
  base: "./",
  define: { "import.meta.env.VITE_BUILD": JSON.stringify(mode === "production" ? BUILD : "") },
  plugins: mode === "single" ? [react(), front, viteSingleFile()] : [react(), front, withoutSearchText, version, offline],
  build: { outDir: mode === "single" ? "dist-single" : "dist" },
}));

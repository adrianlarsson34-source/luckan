import react from "@vitejs/plugin-react";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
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

/** The questions and answers have an address of their own, since search engines see the rest of the site as one page. */
const questions: Plugin = {
  name: "questions",
  enforce: "post",
  generateBundle(_, bundle) {
    const css = Object.keys(bundle).find((name) => /^assets\/index-.*\.css$/.test(name));
    const page = bundle["index.html"];
    // The same script as on the start page, which the rules for the browser already allow.
    const theme = page?.type === "asset" && /<script>[^<]*dataset\.theme[\s\S]*?<\/script>/.exec(String(page.source))?.[0];
    if (!css || !theme) throw new Error("The page with questions cannot be made.");
    this.emitFile({ type: "asset", fileName: "fragor.html", source: readFileSync(new URL("src/fragor.html", import.meta.url), "utf8").replace("%CSS%", css).replace("%THEME%", () => theme) });
    const urls = ["", "fragor"].map((path) => `<url><loc>https://luckan.axiomenn.workers.dev/${path}</loc></url>`).join("");
    this.emitFile({ type: "asset", fileName: "sitemap.xml", source: `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>` });
    this.emitFile({ type: "asset", fileName: "robots.txt", source: "User-agent: *\nAllow: /\nSitemap: https://luckan.axiomenn.workers.dev/sitemap.xml\n" });
  },
};

/** What others have made and is part of the finished page, with the terms that must follow with it. */
const PARTS = ["react", "react-dom", "scheduler", "matter-js", "ts-fsrs", "@fontsource-variable/familjen-grotesk", "@fontsource-variable/source-serif-4"];
const licences: Plugin = {
  name: "licences",
  generateBundle() {
    const texts = PARTS.map((name) => {
      const folder = new URL(`node_modules/${name}/`, import.meta.url);
      const file = existsSync(folder) && readdirSync(folder).find((entry) => /^licen[sc]e/i.test(entry));
      if (!file) throw new Error(`${name} has no licence text.`);
      const { version, license } = JSON.parse(readFileSync(new URL("package.json", folder), "utf8")) as { version: string; license: string };
      return `${name} ${version} (${license})\n\n${readFileSync(new URL(file, folder), "utf8").trim()}`;
    });
    this.emitFile({ type: "asset", fileName: "licenser.txt", source: `Axiom använder de här delarna, som andra har gjort.\n\n${texts.join(`\n\n${"-".repeat(72)}\n\n`)}\n` });
  },
};

/** Rules for the browser, which Cloudflare sends with every file. Only code from the site itself may run, and nobody may show the site inside their own. */
const headers: Plugin = {
  name: "headers",
  enforce: "post",
  generateBundle(_, bundle) {
    const page = bundle["index.html"];
    if (page?.type !== "asset") throw new Error("The page is missing.");
    const scripts = [...String(page.source).matchAll(/<script>([\s\S]*?)<\/script>/g)].map(([, code]) => `'sha256-${createHash("sha256").update(code!).digest("base64")}'`);
    const policy = [
      "default-src 'self'", `script-src 'self' ${scripts.join(" ")}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self' data:",
      "connect-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
    ].join("; ");
    this.emitFile({
      type: "asset", fileName: "_headers",
      source: `/*\n  Content-Security-Policy: ${policy}\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n  Strict-Transport-Security: max-age=31536000\n`,
    });
  },
};

/** How many words take turns as the word of the day. */
const DAILY = 120;
/** The start page needs two numbers and the words of the day, so it does not have to wait for the whole list. */
const front: Plugin = {
  name: "front",
  resolveId: (id) => (id === "virtual:front" ? "\0front" : null),
  load(id) {
    if (id !== "\0front") return null;
    const path = new URL("src/data/words.json", import.meta.url).pathname;
    this.addWatchFile(path);
    const words: { word: string; meaning: string; example?: string; exam?: string; retired?: boolean }[] = JSON.parse(readFileSync(path, "utf8")).filter(({ retired }: { retired?: boolean }) => !retired);
    // Short words from the latest exams, spread over the alphabet so that two days in a row are not alike.
    const recent = words.filter(({ word, example, exam }) => example && word.length <= 13 && !/[ .]/.test(word) && Number(exam?.slice(-4)) >= 2015);
    const step = Math.floor(recent.length / DAILY);
    const daily = Array.from({ length: DAILY }, (_, i) => recent[((i * 47) % DAILY) * step]!).map(({ word, meaning, example, exam }) => ({ word, meaning, example, exam }));
    return `export const daily = ${JSON.stringify(daily)}; export const total = ${words.length}; export const fromExams = ${words.filter(({ exam }) => exam).length};`;
  },
};

// `--mode single` bundles everything into one HTML file that can be opened or shared as is.
export default defineConfig(({ mode }) => ({
  base: "./",
  define: { "import.meta.env.VITE_BUILD": JSON.stringify(mode === "production" ? BUILD : "") },
  plugins: mode === "single" ? [react(), front, viteSingleFile()] : [react(), front, withoutSearchText, version, offline, licences, questions, headers],
  build: { outDir: mode === "single" ? "dist-single" : "dist" },
}));

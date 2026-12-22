import react from "@vitejs/plugin-react";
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

// `--mode single` bundles everything into one HTML file that can be opened or shared as is.
export default defineConfig(({ mode }) => ({
  base: "./",
  define: { "import.meta.env.VITE_BUILD": JSON.stringify(mode === "production" ? BUILD : "") },
  plugins: mode === "single" ? [react(), viteSingleFile()] : [react(), withoutSearchText, version],
  build: { outDir: mode === "single" ? "dist-single" : "dist" },
}));

import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

/** The search text is only meant for the copy that is shown inside Claude. */
const withoutSearchText: Plugin = {
  name: "without-search-text",
  transformIndexHtml: (html) => html.replace(/\s*<meta name="claude:search"[^>]*>/, ""),
};

// `--mode single` bundles everything into one HTML file that can be opened or shared as is.
export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: mode === "single" ? [react(), viteSingleFile()] : [react(), withoutSearchText],
  build: { outDir: mode === "single" ? "dist-single" : "dist" },
}));

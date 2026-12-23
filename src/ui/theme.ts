import { useCallback, useLayoutEffect } from "react";
import { useStored } from "./store.ts";

/** Light until the visitor chooses. Index.html reads the same key before anything is shown, so that the page never flashes. */
export const THEME_KEY = "luckan.tema";
export type Theme = "dark" | "light";
export const isTheme = (theme: unknown): theme is Theme => theme === "dark" || theme === "light";

export const GROUND: Record<Theme, string> = { dark: "#0b1437", light: "#cfe3ff" };

export function useTheme(): [Theme, () => void] {
  const [theme, setTheme] = useStored<Theme>(THEME_KEY, "light", isTheme);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", GROUND[theme]);
  }, [theme]);
  return [theme, useCallback(() => setTheme((before) => (before === "dark" ? "light" : "dark")), [setTheme])];
}

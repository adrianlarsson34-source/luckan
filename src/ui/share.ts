export const ADDRESS = "https://adrianlarsson34-source.github.io/luckan/";

/** Opens the share sheet, or copies the text where there is none. Returns what to tell the visitor. */
export async function share(text: string, url: string): Promise<string> {
  try {
    if (navigator.share) {
      await navigator.share({ text, url });
      return "";
    }
    await navigator.clipboard.writeText(`${text} ${url}`);
    return "Länken är kopierad. Klistra in den i ett meddelande.";
  } catch (error) {
    return (error as Error).name === "AbortError" ? "" : "Det gick inte att dela härifrån. Markera länken och kopiera den:";
  }
}

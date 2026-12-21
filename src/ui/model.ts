import { cleanRequest, generateItems, type AskModel, type GenerationResult, type Step } from "../core/pipeline.ts";
import type { GenerationRequest } from "../core/types.ts";

type Sample = { json(prompt: string, options?: object): Promise<unknown> };
declare global {
  interface Window {
    claude?: { use?(name: string): Promise<unknown> };
  }
}

export type Generator = (request: GenerationRequest, onStep: (step: Step) => void) => Promise<GenerationResult>;

/**
 * Two ways to reach Claude: the site's own server, which holds the API key, or, when the page
 * is shown inside Claude, the visitor's own account. Resolves to null when there is neither.
 */
export async function findGenerator(): Promise<Generator | null> {
  if (import.meta.env.VITE_GENERATOR_API) return viaServer;
  const sample = (await window.claude?.use?.("sample")) as Sample | null | undefined;
  if (!sample) return null;
  const ask: AskModel = (_, prompt) => sample.json(prompt, { cache: false });
  return (request, onStep) => {
    const wanted = cleanRequest(request);
    if (!wanted) return Promise.reject({ code: "invalid_request" });
    return generateItems(wanted, ask, { onStep });
  };
}

const viaServer: Generator = async (request, onStep) => {
  onStep("write");
  const response = await fetch("/api/generate", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(request),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body) throw { code: body?.error ?? "generation_failed" };
  return body as GenerationResult;
};

export function errorText(error: unknown): string {
  const code = (error as { code?: string } | null)?.code;
  switch (code) {
    case "not_granted":
    case "sampling_disabled":
      return "Sidan har inte fått tillåtelse att använda AI. Ladda om sidan om du vill godkänna det.";
    case "rate_limited":
      return "Gränsen för nya uppgifter är nådd just nu. Försök igen om en stund.";
    case "session_expired":
      return "Du behöver logga in igen.";
    case "invalid_request":
    case "refused":
      return "Det gick inte att skapa uppgifter om det ämnet. Prova ett annat.";
    default:
      return "Något gick fel när uppgifterna skapades. Försök igen.";
  }
}

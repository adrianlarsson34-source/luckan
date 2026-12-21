import { cleanRequest, generateItems } from "../src/core/pipeline.ts";
import { claudeModel } from "../src/server/claude.ts";

export const maxDuration = 300;

const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_WINDOW = 10;
const calls = new Map<string, number[]>();

/** Per server instance only. The spending limit in the Claude Console is the real safeguard. */
function allowed(visitor: string, now = Date.now()): boolean {
  const recent = (calls.get(visitor) ?? []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) return false;
  calls.set(visitor, [...recent, now]);
  return true;
}

export async function POST(request: Request): Promise<Response> {
  const body = await request.json().catch(() => null);
  const wanted = cleanRequest(body);
  if (!wanted) return Response.json({ error: "invalid_request" }, { status: 400 });

  const visitor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!allowed(visitor)) return Response.json({ error: "rate_limited" }, { status: 429 });

  try {
    return Response.json(await generateItems(wanted, claudeModel()));
  } catch (error) {
    console.error("Generation failed", error);
    return Response.json({ error: "generation_failed" }, { status: 502 });
  }
}

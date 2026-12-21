import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import type { AskModel } from "../core/pipeline.ts";

const drafts = z.object({
  items: z.array(
    z.object({
      text: z.string(),
      options: z.array(z.object({ words: z.array(z.string()), why: z.string() })),
      answer: z.number(),
      glossary: z.array(z.object({ word: z.string(), meaning: z.string() })),
    }),
  ),
});

const verdict = z.enum(["passar", "tveksamt", "fel"]);
const reviews = z.object({
  reviews: z.array(
    z.object({
      best: z.enum(["A", "B", "C", "D"]),
      verdicts: z.object({ A: verdict, B: verdict, C: verdict, D: verdict }),
      language: z.boolean(),
      problem: z.string(),
    }),
  ),
});

export const MODEL = "claude-opus-5-6";

/** Reads the API key from the environment, so it never reaches the browser. */
export function claudeModel(client = new Anthropic()): AskModel {
  return async (step, prompt) => {
    const message = await client.messages
      .stream({
        model: MODEL,
        max_tokens: 32000,
        thinking: { type: "adaptive" },
        output_config: {
          effort: "medium",
          format: zodOutputFormat(step === "write" ? drafts : reviews),
        },
        messages: [{ role: "user", content: prompt }],
      })
      .finalMessage();
    if (message.stop_reason !== "end_turn") {
      throw new Error(`Claude stopped early: ${message.stop_reason}`);
    }
    const text = message.content.find((block) => block.type === "text")?.text ?? "";
    return JSON.parse(text);
  };
}

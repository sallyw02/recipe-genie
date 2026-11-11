import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { AI_MODEL, type OrganizedRecipe, parseOrganizedRecipe, RECIPE_SCHEMA, SYSTEM_PROMPT } from "./recipe-ai";

let client: Anthropic | undefined;

export function aiConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

// Sends pasted recipe text to Claude and returns the organized recipe, or null when the
// model refused, ran out of room, or replied with something unusable.
// Network and API errors are thrown for the caller to handle.
export async function organizeRecipeText(text: string): Promise<OrganizedRecipe | null> {
  // One retry within 20s each keeps the worst case well under the hosting time limit.
  client ??= new Anthropic({ timeout: 20_000, maxRetries: 1 });
  const response = await client.messages.create({
    model: AI_MODEL,
    max_tokens: 4000,
    output_config: { effort: "low", format: { type: "json_schema", schema: RECIPE_SCHEMA } },
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: text }],
  });
  if (response.stop_reason !== "end_turn") return null;

  const reply = response.content.find((block) => block.type === "text");
  return reply ? parseOrganizedRecipe(reply.text) : null;
}

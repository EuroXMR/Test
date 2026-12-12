// One place that calls Claude with a JSON-schema answer. Sonnet 5.5 gets the
// API's server-side refusal fallback; Haiku 5.5 has none, so it's a plain call.
import Anthropic from "@anthropic-ai/sdk";

export interface Ask {
  apiKey: string;
  model: string;
  system: string;
  content: Anthropic.ContentBlockParam[];
  schema: Record<string, unknown>;
  maxTokens: number;
  timeoutMs?: number;
}
export interface Answer { text: string; usage: { input_tokens: number; output_tokens: number; cache_creation_input_tokens?: number | null; cache_read_input_tokens?: number | null } }

export async function askJson({ apiKey, model, system, content, schema, maxTokens, timeoutMs = 45_000 }: Ask): Promise<Answer> {
  const client = new Anthropic({ apiKey, maxRetries: 1, timeout: timeoutMs });
  // effort "low": these are short, well-specified tasks; thinking still runs
  // adaptively, so max_tokens leaves room for it.
  const output_config = { effort: "low" as const, format: { type: "json_schema" as const, schema } };
  const messages: Anthropic.MessageParam[] = [{ role: "user", content }];

  const response = model.startsWith("claude-sonnet")
    ? await client.beta.messages.create({ model, max_tokens: maxTokens, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default", output_config, system, messages })
    : await client.messages.create({ model, max_tokens: maxTokens, output_config, system, messages });

  if (response.stop_reason === "refusal") throw new Error("The model declined this request.");
  if (response.stop_reason === "max_tokens") throw new Error("The answer was cut off. Try a smaller input.");
  const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  const u = response.usage;
  return { text, usage: { input_tokens: u.input_tokens, output_tokens: u.output_tokens, cache_creation_input_tokens: u.cache_creation_input_tokens, cache_read_input_tokens: u.cache_read_input_tokens } };
}

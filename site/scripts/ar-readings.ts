// Regenerates src/content/ar-readings.json: real Claude Sonnet 5.5 readings of the
// rock band photos, shown as the AR overlay. Run: ANTHROPIC_API_KEY=… node scripts/ar-readings.ts
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import Anthropic from "@anthropic-ai/sdk";
const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY! });
const schema = {
  type: "object", additionalProperties: false, required: ["lithology", "confidence", "summary", "features", "points"],
  properties: {
    lithology: { type: "string" }, confidence: { type: "string", enum: ["low", "medium", "high"] },
    summary: { type: "string", description: "One short line, like a heads-up display reading." },
    // Logged in the order a geologist logs core: lithology, then alteration, then veining.
    features: { type: "object", additionalProperties: false, required: ["alteration", "veining", "texture"],
      properties: { alteration: { type: "string" }, veining: { type: "string" }, texture: { type: "string" } } },
    points: { type: "array", items: { type: "object", additionalProperties: false, required: ["x", "y", "label"],
      properties: { x: { type: "number", description: "0–100, % from left" }, y: { type: "number", description: "0–100, % from top" }, label: { type: "string", description: "2–4 words" } } } },
  },
};
const SYSTEM = `You are the vision assistant in a pair of AR glasses used by a geology technician logging drill core. Look at the photo and give a terse heads-up reading: the most likely lithology, an honest confidence, one summary line (max 12 words), then, in core-logging order, alteration and veining, plus texture (2–6 words each; say "none visible" if so), and 2–3 points where a specific feature is clearly visible, as x/y percentages of the image, each with a 2–4 word label. Describe only what is visible.`;
const out: Record<string, unknown> = {};
for (const name of ["core-trays", "banded-iron", "basalt", "granite"]) {
  const buf = await sharp(readFileSync(`/home/user/Test/site/public/motion/${name}-1600.webp`)).resize(1280).jpeg({ quality: 85 }).toBuffer();
  const r = await client.messages.create({
    model: "claude-sonnet-5-5", max_tokens: 3000, system: SYSTEM,
    output_config: { effort: "low", format: { type: "json_schema", schema } },
    messages: [{ role: "user", content: [{ type: "image", source: { type: "base64", media_type: "image/jpeg", data: buf.toString("base64") } }, { type: "text", text: "Reading?" }] }],
  });
  const text = r.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  out[name] = JSON.parse(text);
  console.log(name, "→", (out[name] as { lithology: string }).lithology, `(${(out[name] as { confidence: string }).confidence})`, r.usage.input_tokens, "+", r.usage.output_tokens);
}
writeFileSync("/home/user/Test/site/src/content/ar-readings.json", JSON.stringify({ model: "claude-sonnet-5-5", date: "2026-11-29", readings: out }, null, 2) + "\n");

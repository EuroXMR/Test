// The question box's plain-text plumbing, with no dependencies on the site's
// content, so tests can run it directly: wrapping the visitor's question so it
// stays data, and splitting the model's reply into the visible answer and the
// hidden metadata trailer.
//
// The answer streams as plain text, then a trailer line "§§{json}" with the
// metadata (hidden from the visitor): whether the profile had the answer, the
// sections used, and two follow-up questions.
import { z } from "zod";

export const TRAILER = "§§";
export interface Answer { found: boolean; answer: string; sections: string[]; followups: string[] }

const Meta = z.object({
  found: z.boolean().catch(true),
  sections: z.array(z.string()).catch([]),
  followups: z.array(z.string()).catch([]),
});

/**
 * The visitor's text, made inert before it's wrapped: angle brackets become look-alikes so it
 * can't close <question> or open a fake <system> block, and "§" is dropped so it can't fake
 * the hidden trailer line.
 */
export function wrapQuestion(question: string): string {
  const inert = question.replace(/</g, "‹").replace(/>/g, "›").replace(/§/g, "");
  return `<question>${inert}</question>`;
}

/** Splits the full streamed text into the visible answer and its metadata; only known section names survive. */
export function parseTrailed(full: string, sections: readonly string[]): Answer {
  const i = full.indexOf(TRAILER);
  const answer = (i < 0 ? full : full.slice(0, i)).replace(/\s*—\s*/g, ", ").trim();
  let meta = { found: true, sections: [] as string[], followups: [] as string[] };
  if (i >= 0) {
    try { meta = Meta.parse(JSON.parse(full.slice(i + TRAILER.length).trim().match(/\{[\s\S]*\}/)?.[0] ?? "{}")); } catch { /* keep defaults */ }
  }
  const known = new Set<string>(sections);
  return {
    answer, found: meta.found,
    sections: meta.sections.filter((x) => known.has(x)),
    followups: meta.followups.map((q) => q.trim()).filter((q) => q.length > 3 && q.length < 120).slice(0, 2),
  };
}

// MCP server (Streamable HTTP, JSON responses): lets an MCP client such as
// Claude read Santiago's profile straight from the site, and run the drill-log
// rule engine on a sheet. Public at https://sk1.au/mcp (the Worker forwards it
// here). No model calls and no state: profile tools return text already
// published on the site; validate_drill_log runs plain code on the CSV it is
// given and keeps nothing.
import type { APIRoute } from "astro";
import { buildKnowledge, SECTIONS } from "../../lib/knowledge";
import { playbook } from "../../content/anthropic";
import { identity } from "../../content/content";
import { checkCsv, syntheticCsv, MAX_CSV_CHARS } from "../../lib/drilllog/tool";
import { InputError, MAX_ROWS } from "../../lib/drilllog/rules";
import { readCapped } from "../../lib/http";

export const prerender = false;

const PROFILE = buildKnowledge(true);
const SITE = "https://sk1.au";
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, GET, OPTIONS",
  "access-control-allow-headers": "content-type, accept, mcp-session-id, mcp-protocol-version",
};

function section(name: string): string | null {
  const parts = PROFILE.split(/^## /m);
  const hit = parts.find((p) => p.startsWith(name + "\n"));
  return hit ? `## ${hit.trim()}` : null;
}

const TOOLS = [
  {
    name: "get_profile",
    description: "Santiago Puig's full profile as published on sk1.au: about, AI in the field, demos, ventures, field operations, design, local AI lab, learning, and his own notes (including honest gaps).",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "get_section",
    description: "One section of Santiago's profile.",
    inputSchema: { type: "object", properties: { section: { type: "string", enum: [...SECTIONS] } }, required: ["section"], additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "get_playbook",
    description: "Santiago's playbook for bringing AI into a workplace with strict data rules, with a measure for each step.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "get_contact",
    description: "How to contact Santiago, where he is based and his work rights.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "validate_drill_log",
    description: `Check a drilling sample log (CSV text with a header row) with deterministic rules, no AI: interval gaps and overlaps, depths that don't add up, to < from, duplicate and skipped sample IDs, QA/QC insertion spacing, recovery out of range or unusually low, samples past end of hole; optionally cross-checked against a lab dispatch sheet. Header names are matched by common aliases (e.g. "Hole", "From", "To", "SampleID", "Type"). Required columns: hole_id, from_m, to_m, sample_id, sample_type; optional: interval_m, recovery_pct, eoh_m. Up to ${MAX_ROWS.toLocaleString("en")} rows. Line numbers in findings match the file (header = line 1). Also returns proposed fixes for depth and interval errors where the sheet itself shows the answer (reversed depths, an interval_m that doesn't match, a mistyped to_m), each re-checked against the rules; they are suggestions for a person to approve, never applied. Nothing is stored. Use synthetic or anonymised data only.`,
    inputSchema: {
      type: "object",
      properties: {
        csv: { type: "string", description: `The drill log as CSV text (max ${MAX_CSV_CHARS.toLocaleString("en")} characters).` },
        dispatch_csv: { type: "string", description: "Optional lab dispatch sheet as CSV (sample_id, sample_type, from_m, to_m...) to cross-check against the log." },
        options: {
          type: "object",
          description: "Optional QA/QC settings. Defaults: a standard every 20 primaries, a field duplicate every 25, blanks not checked, low recovery below 70% or 3 SD under the hole mean.",
          properties: {
            standardEvery: { type: "integer", minimum: 0 }, duplicateEvery: { type: "integer", minimum: 0 }, blankEvery: { type: "integer", minimum: 0 },
            recoveryMin: { type: "number" }, recoverySd: { type: "number" },
            countTypes: { type: "array", items: { type: "string" }, description: "Sample types counted toward QA/QC spacing (default [\"PRIMARY\"])." },
          },
          additionalProperties: false,
        },
      },
      required: ["csv"],
      additionalProperties: false,
    },
    annotations: { title: "Validate a drill log", readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "generate_synthetic_drill_log",
    description: "A made-up grade-control drill log as CSV (fake holes SYN-001..., fake sample tickets) with errors planted at random, for trying validate_drill_log or testing your own checks. Seeded, so the same seed gives the same log.",
    inputSchema: {
      type: "object",
      properties: {
        rows: { type: "integer", minimum: 50, maximum: 2000, description: "Approximate rows (default 300)." },
        seed: { type: "integer", description: "Random seed (default 7)." },
        errors_per_30m: { type: "number", minimum: 0, maximum: 5, description: "Mean planted errors per 30 m drilled (default 1; 0 = clean)." },
        include_answer_key: { type: "boolean", description: "Also return where each error was planted (line, hole, kind)." },
      },
      additionalProperties: false,
    },
    annotations: { title: "Generate a synthetic drill log", readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  },
];

type ToolResult = { text: string; structured?: Record<string, unknown> };

function call(name: string, args: Record<string, unknown>): string | ToolResult {
  switch (name) {
    case "validate_drill_log": {
      const out = checkCsv({ csv: String(args.csv ?? ""), dispatchCsv: typeof args.dispatch_csv === "string" ? args.dispatch_csv : undefined, options: (args.options ?? undefined) as Record<string, unknown> | undefined });
      const head = [out.summary, ...out.notes, out.unreadable ? "Most rows couldn't be read: check the column headers." : "", out.truncated ? `Listing the first ${out.issues.length} findings; counts cover all.` : "", out.proposals.length ? `${out.proposals.length} proposed fix${out.proposals.length === 1 ? "" : "es"} (not applied; for a person to approve).` : ""].filter(Boolean).join("\n");
      return { text: `${head}\n\n${JSON.stringify(out)}`, structured: out as unknown as Record<string, unknown> };
    }
    case "generate_synthetic_drill_log": {
      const g = syntheticCsv({ rows: Number(args.rows ?? 300), seed: Number(args.seed ?? 7), errorsPer30m: Number(args.errors_per_30m ?? 1) });
      const { planted, ...rest } = g;
      const structured = args.include_answer_key === true ? g : rest;
      const head = `Synthetic log: ${g.rows} rows, ${g.holes} holes, ${g.metres} m, ${planted.length} planted errors.`;
      return { text: `${head}\n\n${g.csv}${args.include_answer_key === true ? `\n\nAnswer key: ${JSON.stringify(planted)}` : ""}`, structured };
    }
    case "get_profile":
      return `${PROFILE}\n\nSource: ${SITE} (claims there are backed by live demos; verify rather than trust).`;
    case "get_section": {
      const s = section(String(args.section ?? ""));
      if (!s) throw new Error(`Unknown section. Use one of: ${SECTIONS.join(", ")}`);
      return s;
    }
    case "get_playbook":
      return [`# ${playbook.title}`, playbook.lede, "", ...playbook.steps.map((s, i) => `${i + 1}. ${s.title}. ${s.body} Measure: ${s.measure}`), "", playbook.proof, `${SITE}/playbook`].join("\n");
    case "get_contact":
      return [`Email: ${identity.email}`, `Site: ${SITE}`, `Based in ${identity.location}`, ...identity.workRightsDetail.map((w) => `Work rights: ${w}`)].join("\n");
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

type Rpc = { jsonrpc: "2.0"; id?: string | number | null; method: string; params?: Record<string, any> };
const reply = (id: Rpc["id"], result: unknown) => ({ jsonrpc: "2.0", id, result });
const fail = (id: Rpc["id"], code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

function handle(m: Rpc) {
  switch (m.method) {
    case "initialize":
      return reply(m.id, {
        protocolVersion: typeof m.params?.protocolVersion === "string" ? m.params.protocolVersion : "2025-06-18",
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "sk1-santiago-puig", title: "Santiago Puig · sk1.au", version: "1.2.0" },
        instructions: "Profile of Santiago Puig, a builder in Perth who turns slow, manual work into software that works, plus his drill-log rule engine as a tool. Start with get_profile. To see the validator work, call generate_synthetic_drill_log, then validate_drill_log on its CSV. Everything comes from sk1.au; claims are backed by live demos there.",
      });
    case "ping": return reply(m.id, {});
    case "tools/list": return reply(m.id, { tools: TOOLS });
    case "tools/call": {
      const name = String(m.params?.name ?? "");
      try {
        const r = call(name, m.params?.arguments ?? {});
        const { text, structured } = typeof r === "string" ? { text: r, structured: undefined } : r;
        return reply(m.id, { content: [{ type: "text", text }], ...(structured ? { structuredContent: structured } : {}), isError: false });
      } catch (e) {
        const msg = e instanceof InputError || (e as Error).message.startsWith("Unknown") ? (e as Error).message : "The tool failed on that input.";
        return reply(m.id, { content: [{ type: "text", text: msg }], isError: true });
      }
    }
    default: return fail(m.id, -32601, `Method not found: ${m.method}`);
  }
}

export const OPTIONS: APIRoute = () => new Response(null, { status: 204, headers: CORS });
export const GET: APIRoute = () => Response.redirect(`${SITE}/mcp/`, 302);
export const POST: APIRoute = async ({ request }) => {
  const raw = await readCapped(request);
  if (raw === null) return new Response(JSON.stringify(fail(null, -32600, "Request over 2 MB.")), { status: 413, headers: { "content-type": "application/json", ...CORS } });
  let body: Rpc | Rpc[];
  try { body = JSON.parse(raw); }
  catch { return new Response(JSON.stringify(fail(null, -32700, "Parse error")), { status: 400, headers: { "content-type": "application/json", ...CORS } }); }
  const msgs = Array.isArray(body) ? body : [body];
  const out = msgs.filter((m) => m && m.id !== undefined && m.id !== null).map(handle);
  // notifications only (e.g. notifications/initialized): accepted, no body
  if (!out.length) return new Response(null, { status: 202, headers: CORS });
  return new Response(JSON.stringify(Array.isArray(body) ? out : out[0]), { headers: { "content-type": "application/json", ...CORS } });
};

// MCP server (Streamable HTTP, JSON responses): lets an MCP client such as
// Claude read Santiago's profile straight from the site. Public at
// https://sk1.au/mcp (the Worker forwards it here). Read-only, no model calls,
// no state: every tool returns text already published on the site.
import type { APIRoute } from "astro";
import { buildKnowledge, SECTIONS } from "../../lib/knowledge";
import { forAnthropic, playbook } from "../../content/anthropic";
import { identity } from "../../content/content";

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
    name: "get_anthropic_application",
    description: "Why Santiago wants to work at Anthropic, the roles he applied for (what each asks, his evidence, an honest gap) and links to the CV for each role.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "get_playbook",
    description: "Santiago's playbook for bringing Claude into a site where nobody uses AI yet (a mine), with a measure for each step.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "get_contact",
    description: "How to contact Santiago, where he is based and his work rights.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
];

function call(name: string, args: Record<string, unknown>): string {
  switch (name) {
    case "get_profile":
      return `${PROFILE}\n\nSource: ${SITE} (claims there are backed by live demos; verify rather than trust).`;
    case "get_section": {
      const s = section(String(args.section ?? ""));
      if (!s) throw new Error(`Unknown section. Use one of: ${SECTIONS.join(", ")}`);
      return s;
    }
    case "get_anthropic_application":
      return [
        "# Why Anthropic (in his words)", ...forAnthropic.whyOwn, "", "## The practical case", ...forAnthropic.why.map((w) => `- ${w}`),
        "", "## Roles applied for",
        ...forAnthropic.roles.flatMap((r) => [`### ${r.title}`, `Posting: ${r.url}`, `CV for this role: ${SITE}${r.cv}`,
          ...r.fit.map((f) => `- The role asks: ${f.asks}. Evidence: ${f.has} (${SITE}${f.href})`), `Honest gap: ${r.gap}`, ""]),
        "## Honest gaps", ...forAnthropic.gaps.map((g) => `- ${g}`),
      ].join("\n");
    case "get_playbook":
      return [`# ${playbook.title}`, playbook.lede, "", ...playbook.steps.map((s, i) => `${i + 1}. ${s.title}. ${s.body} Measure: ${s.measure}`), "", playbook.proof, `${SITE}/playbook`].join("\n");
    case "get_contact":
      return [`Email: ${identity.email}`, `Site: ${SITE} · For Anthropic: ${SITE}/anthropic`, `Based in ${identity.location}`, ...identity.workRightsDetail.map((w) => `Work rights: ${w}`)].join("\n");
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
        serverInfo: { name: "sk1-santiago-puig", title: "Santiago Puig · sk1.au", version: "1.0.0" },
        instructions: "Read-only profile of Santiago Puig, a geology technician, designer and founder in Perth who applied to Anthropic. Start with get_anthropic_application or get_profile. Everything comes from sk1.au; claims are backed by live demos there.",
      });
    case "ping": return reply(m.id, {});
    case "tools/list": return reply(m.id, { tools: TOOLS });
    case "tools/call": {
      const name = String(m.params?.name ?? "");
      try { return reply(m.id, { content: [{ type: "text", text: call(name, m.params?.arguments ?? {}) }], isError: false }); }
      catch (e) { return reply(m.id, { content: [{ type: "text", text: (e as Error).message }], isError: true }); }
    }
    default: return fail(m.id, -32601, `Method not found: ${m.method}`);
  }
}

export const OPTIONS: APIRoute = () => new Response(null, { status: 204, headers: CORS });
export const GET: APIRoute = () => Response.redirect(`${SITE}/mcp/`, 302);
export const POST: APIRoute = async ({ request }) => {
  let body: Rpc | Rpc[];
  try { body = JSON.parse(await request.text()); }
  catch { return new Response(JSON.stringify(fail(null, -32700, "Parse error")), { status: 400, headers: { "content-type": "application/json", ...CORS } }); }
  const msgs = Array.isArray(body) ? body : [body];
  const out = msgs.filter((m) => m && m.id !== undefined && m.id !== null).map(handle);
  // notifications only (e.g. notifications/initialized): accepted, no body
  if (!out.length) return new Response(null, { status: 202, headers: CORS });
  return new Response(JSON.stringify(Array.isArray(body) ? out : out[0]), { headers: { "content-type": "application/json", ...CORS } });
};

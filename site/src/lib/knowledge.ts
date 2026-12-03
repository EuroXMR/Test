// The only knowledge the "Ask about Santiago" box may use: the site's own
// content, flattened to plain text with section labels the model can cite.
import { identity, hero, field, ventures, operations, design, lab, learning, demos } from "../content/content";
import notes from "../content/notes.md?raw";

export const SECTIONS = ["About", "AI in the field", "Live demos", "Ventures", "Field operations", "Design", "Local AI lab", "Currently learning", "Santiago's notes"] as const;

const strip = (t: string) => t.replace(/\[TODO:[^\]]*\]/g, "").replace(/\s+/g, " ").trim();
const lines = (xs: (string | undefined | false)[]) => xs.filter(Boolean).map((x) => `- ${strip(x as string)}`).join("\n");

export function buildKnowledge(includeNotes = true): string {
  return [
    `## About`,
    lines([
      `Name: ${identity.fullName}. Based in ${identity.location}. ${identity.workRights}.`,
      ...identity.workRightsDetail.map((w) => `Work rights: ${w}.`),
      `Contact: ${identity.email} (site: sk1.au). LinkedIn: ${identity.linkedin}`,
      identity.background,
      `Languages: ${identity.languages.join(", ")}.`,
      `Has lived, studied or worked in: ${identity.countries.join(", ")}.`,
      `Outside work: ${identity.interests}`,
      `Headline: ${hero.headline}`,
      hero.subheadline,
      hero.currently,
    ]),
    `## AI in the field`,
    strip(field.intro),
    ...field.cases.map((c) => lines([
      `${c.title}${c.badge ? ` (${c.badge})` : ""}${c.stat ? `, ${c.stat}` : ""}`,
      `Problem: ${c.problem}`, `What he did: ${c.whatIDid}`, c.result && `Result: ${c.result}`, c.note,
    ])),
    `## Live demos`,
    lines([`${demos.validator.title}: ${demos.validator.blurb}`, `${demos.lithology.title}: ${demos.lithology.blurb} ${demos.lithology.disclaimer}`]),
    `## Ventures`,
    ...ventures.items.map((v) => lines([`${v.name} (${v.role}; status: ${v.status})`, v.whatItIs, v.proof, v.link && `Link: ${v.link.href}`])),
    `## Field operations`,
    strip(operations.callout),
    lines(operations.roles.map((r) => `${r.title}, ${r.org}${r.place ? `, ${r.place}` : ""}${r.dates ? `, ${r.dates}` : ""}. ${(r.notes ?? []).join(" ")}`)),
    lines([`Certifications: ${operations.certifications.map((c) => `${c.name}${c.detail ? ` (${c.detail})` : ""}, ${c.issuer}`).join("; ")}`, operations.study, `Geology software: ${operations.software.map((x) => `${x.name}: ${x.what}`).join("; ")}`]),
    `## Design`,
    lines([design.line, design.degree, design.exchange, design.balenciaga, design.practice, ...design.highlights,
      `3D tools: ${design.tools.join(", ")}`, `2D and video tools: ${design.tools2d.join(", ")}`, design.adobe,
      ...design.gallery.map((g) => `Portfolio piece: ${g.caption}`)]),
    `## Local AI lab`,
    lines([lab.intro, `Models: ${lab.models}`, `Hardware: ${lab.hardware}`, lab.skills]),
    `## Currently learning`,
    lines(learning.items),
    ...(includeNotes ? [`## Santiago's notes`, notes.replace(/^#.*$/gm, "").replace(/^Facts and context[\s\S]*?interview\.\n/m, "").trim()] : []),
  ].join("\n");
}

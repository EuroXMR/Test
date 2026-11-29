// Photographs for the scan bands. AI-generated with Higgsfield (GPT Image 2.6)
// on 2026-11-28 in a realistic documentary style, and labelled "AI-generated
// image" on the page: they are illustrations, not real core or real sites.
export interface BandImage { file: string; label: string; ratio: number; ar?: string }
export const bandImages: Record<string, BandImage> = {
  trays: { file: "core-trays", label: "Core trays", ratio: 2688 / 1152, ar: "core-trays" },
  bif: { file: "banded-iron", label: "Banded iron formation", ratio: 2688 / 1520, ar: "banded-iron" },
  basalt: { file: "basalt", label: "Cut basalt", ratio: 2688 / 1520, ar: "basalt" },
  granite: { file: "granite", label: "Coarse granite", ratio: 2688 / 1520, ar: "granite" },
  rig: { file: "diamond-rig", label: "Diamond rig", ratio: 2688 / 1520 },
  shed: { file: "core-shed", label: "Core shed", ratio: 2688 / 1152 },
};

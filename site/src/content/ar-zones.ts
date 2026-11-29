// Where each logged feature sits on the band photos, as boxes in % of the
// image (x, y, w, h), so the AR overlay can light up a zone and say how far it
// runs. Marked by Claude from the photos, in logging order: lithology, then
// alteration, then veining, then structure. Rows count down from the top tray.
export type ZoneKind = "lithology" | "alteration" | "veining" | "structure";
export interface Zone { kind: ZoneKind; label: string; extent: string; boxes: [number, number, number, number][] }
export const arZones: Record<string, Zone[]> = {
  "core-trays": [
    { kind: "lithology", label: "Dark green-grey mafic host", extent: "Row 1 full · row 3 from 55 % · row 4 full · row 5 from 80 %",
      boxes: [[16, 9, 67, 11], [59, 41, 31, 14], [12, 59, 81, 14], [75, 76, 17, 17]] },
    { kind: "alteration", label: "Red-brown iron-oxide oxidation", extent: "Row 2 full run · row 5, 55–78 %",
      boxes: [[11, 25, 76, 12], [55, 76, 20, 17]] },
    { kind: "veining", label: "White quartz veining and breccia", extent: "Row 3, 0–45 % · row 5, 0–50 %",
      boxes: [[13, 41, 38, 14], [13, 76, 42, 17]] },
  ],
  "banded-iron": [
    { kind: "lithology", label: "Banded iron formation", extent: "All three rows, full length",
      boxes: [[1, 3, 98, 29], [1, 35, 98, 30], [1, 69, 98, 31]] },
    { kind: "alteration", label: "Strongest red hematite staining", extent: "Row 1, 22–52 % · row 2, 50–75 %",
      boxes: [[22, 5, 30, 26], [50, 38, 25, 26]] },
    { kind: "structure", label: "Fractures across the banding", extent: "Row 1 break at 42–54 % · row 3 crack at 58–66 %",
      boxes: [[42, 5, 12, 25], [58, 72, 8, 26]] },
  ],
  basalt: [
    { kind: "lithology", label: "Fine-grained basalt", extent: "Front half-core full length · two rows behind",
      boxes: [[3, 30, 96, 44], [12, 17, 88, 11]] },
    { kind: "veining", label: "Thin white veinlets", extent: "Network at 36–66 % · short vein near 13 % · vein at 72–94 %",
      boxes: [[36, 33, 30, 24], [12, 56, 9, 12], [72, 44, 22, 11]] },
  ],
  granite: [
    { kind: "lithology", label: "Coarse pink granite", extent: "Row 1, 0–70 % · row 2 full · row 3 both ends",
      boxes: [[10, 3, 60, 25], [4, 33, 96, 29], [4, 68, 43, 30], [70, 67, 30, 31]] },
    { kind: "alteration", label: "Pink K-feldspar tint", extent: "Strongest on row 2, 25–65 %",
      boxes: [[25, 34, 40, 27]] },
    { kind: "structure", label: "Broken core and open fracture", extent: "Rubble row 1 from 70 % and row 3, 47–70 % · fracture row 2 at 15–21 %",
      boxes: [[70, 2, 30, 25], [46, 68, 24, 31], [15, 35, 6, 26]] },
  ],
};

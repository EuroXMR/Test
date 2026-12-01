// /evals: the Haiku 5.5 vs Sonnet 5.5 test on labelled public core photos,
// run on 2026-11-29 with the site's own lithology prompt. Only results
// recorded in BUILD_LOG.md at the time; anything not recorded says so.
export const evals = {
  title: "Claude Haiku 5.5 vs Sonnet 5.5 on real core photos",
  lede: "Before choosing a model for the lithology demo, I tested both on four openly licensed core photos whose source states the rock type. Same prompt, same code as the live demo. Small sample, honest results.",
  method: [
    "Four public photos from Wikimedia Commons, each with the uploader's own rock name as the reference.",
    "Each model got the same system prompt the demo uses: name the likely lithology, describe alteration and veining, give an honest confidence, list alternatives and physical checks.",
    "Scored as right, close (the right answer as first alternative), or missed. Confidence was read for whether the model knew when it was unsure.",
  ],
  rows: [
    { id: "komatiite", reference: "Komatiite with spinifex texture (Widgiemooltha, WA)", haiku: { said: "Hornfels", score: "missed" }, sonnet: { said: "Spinifex-textured komatiite", score: "right" } },
    { id: "conglomerate", reference: "Polymict conglomerate", haiku: { said: "Conglomerate", score: "right" }, sonnet: { said: "Conglomerate", score: "right" } },
    { id: "listwanite", reference: "Listwanite (carbonate-altered ultramafic, Oman)", haiku: { said: "Not listwanite (exact answer not recorded)", score: "missed" }, sonnet: { said: "Not listwanite, but low confidence, with carbonate and alteration options", score: "missed" } },
    { id: "dolostone", reference: "Dolostone (Ohio)", haiku: { said: "Limestone, dolostone as first alternative", score: "close" }, sonnet: { said: "Limestone, dolostone as first alternative", score: "close" } },
  ],
  findings: [
    "Sonnet named the hardest rock, a WA komatiite, from its spinifex texture. Haiku called it hornfels.",
    "Neither recognised the listwanite, an unusual altered rock. Sonnet said it was unsure and pointed at carbonate alteration, which is the right direction; that honesty matters more than a lucky guess.",
    "Both confused dolostone with limestone, which is fair: from a photo they look alike, and a drop of dilute acid is the real test. Both listed dolostone as the first alternative.",
  ],
  decision: "Sonnet 5.5 reads photos in the demo (about US$0.015 a photo); Haiku 5.5 runs the text-only drill-log validator (about US$0.001 a run). No model is reliable at photo-only lithology, so the demo always shows confidence, alternatives, physical checks and the photo's own label.",
  limits: "Four photos is a smoke test, not a benchmark. The next step would be a larger labelled set from real core trays, scored by a geologist, with confidence calibration measured properly.",
};

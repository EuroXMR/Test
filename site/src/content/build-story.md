### How the work was split
I wrote a brief: the goal, the rules, every fact, and the phases. Claude Code built from it one phase at a time and stopped after each one for my review. My job was direction: deciding what to show, correcting facts, and rejecting anything that didn't feel right.

### Rules I set from day one
- **No invented facts.** Anything missing stayed a visible placeholder until I confirmed it.
- **No employer or client data**, anywhere. A check runs before every build and fails it on anything that looks like a real site name, hole ID, address or phone number.
- **The API key never reaches the browser.** The demos run on a server with rate limits, size limits and a daily budget.
- **Accessible and fast:** keyboard and screen reader friendly, a pause button for motion, and a Lighthouse score of 90 or more on phones.

### Decisions worth explaining
- **Rules first, then AI.** The drill-log validator checks the data with plain code first, then asks Claude to explain the findings and look for anything the rules can't express. Rules where rules work, AI where judgement helps.
- **Right model for the job.** I tested Claude Haiku against Claude Sonnet on the same core photos. Sonnet named the rocks more often and was honest when unsure, so it reads photos and Haiku handles the cheaper text work.
- **Honest about limits.** No model can identify rock reliably from a photo alone, so every reading shows its confidence, the alternatives, and the physical checks that would settle it.
- **Cheap to run.** Repeat questions come from a cache, each visitor has limits, and the whole site has a daily cap, so the cost stays small and predictable.
- **Privacy by default.** Photos are resized in your browser and their location data is removed before anything is sent. Nothing is stored.

### What went wrong, and what I took from it
- The first AI images looked like sci-fi posters. We swapped them for realistic photos and label each one as AI-made.
- A cached answer kept showing out-of-date facts after I updated the site. Now any edit clears the old answers automatically.
- One busy day of updates used up the hosting plan's daily storage-write limit, and the question box stopped answering. Now it keeps answering if that happens, and deploys only upload what changed.
- Scrolling felt heavy on slower laptops. We measured it, found the costly effects and rebuilt them, so it now holds 60 fps.

The lesson I keep coming back to: AI is fast, but it needs someone who knows the ground to tell it when it's wrong.

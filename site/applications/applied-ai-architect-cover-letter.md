# Cover letter: Applied AI Architect, Beneficial Deployment (Sydney)

Dear Anthropic hiring team,

I'm applying for the Applied AI Architect, Beneficial Deployment role in Sydney. The posting asks for someone who can get skeptical, slow-moving teams to adopt technology and keep using it, and who earns specialists' trust by showing how something was tested, where it fails and what isn't known yet. That's the work I've been doing on my own, in an industry where almost nobody uses AI.

I'm a Lead Geology Technician in Western Australia. My employer restricts AI tools for security reasons, so I designed a privacy-first way to check our hand-entered drilling data: identifiers stripped first, so the model only sees numbers and standard sample codes. In trial it caught 1–2 errors per hole, roughly one every 30 m drilled, before the data reached the geologists.

I then rebuilt the method in public, on synthetic data, at sk1.au. The drill-log validator runs rules in code first and uses Claude to explain the findings and flag what rules miss. The lithology helper reads core photos and reports confidence, alternatives and the physical checks that would settle it, next to the photo's own label. I chose its model by evaluating Claude Haiku against Sonnet on labelled core photos. Both demos have caching and usage caps, so cost stays predictable. I wrote up how I'd take this into any organisation as a playbook: sk1.au/playbook.

I'm also a founder. MEPA is a not-for-profit I set up for marine monitoring, which has a bid in for an Australian Government tender. I've lived, studied or worked in ten countries and I'm a native Spanish speaker.

My honest gaps: I have fewer years in customer-facing technical roles than the posting asks, and I'm not a software engineer. I build with Claude Code and the API, as the posting allows. What I'd bring is the part that's hard to teach: knowing how to get a tool trusted and used by people who didn't ask for it.

The short version, with evidence, is at sk1.au/anthropic#applied-ai.

Thank you for reading,
Santiago Puig
santiago@sk1.au · sk1.au

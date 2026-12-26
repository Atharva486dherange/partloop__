# PartLoop demo script

Target duration is 2 minutes 50 seconds. Use a fresh local database and the actual application. The edited walkthrough shows verified application captures and a live transfer replay.

| Time | Screen | Narration |
| --- | --- | --- |
| 0:00–0:15 | Home and workbench | When a laptop stops working, useful components are often left inside it. It can be hard to decide whether to repair the laptop or which other device might use those parts. |
| 0:15–0:22 | Scroll-linked hardware story | Look inside the laptop and select a part to see what it does. The hardware view is illustrative. |
| 0:22–0:30 | T480 detail | Search by model or machine type, check the label on your laptop, and select the symptom you see. |
| 0:30–0:46 | SecondLife symptoms and component explorer | SecondLife guides you through symptoms and observations. Select a part to see what it does, what to check and where the device information came from. |
| 0:46–1:00 | Saved recommendation and safety result | The recommendation combines your observations and repair estimate. A hazard stops the assessment and directs you to professional inspection. Only a cleared device can be handed over as a donor. |
| 1:00–1:18 | Recovery inventory | A workshop can add its own devices to Recovery Lab. In this demo, we load twelve synthetic assets with recorded component conditions and estimates. Each part has a passport. |
| 1:18–1:35 | Compatibility explorer | The explorer shows which exact part pairs have reviewed evidence. Unknown and incompatible pairs are visible for inspection and excluded from automatic allocation. |
| 1:35–1:54 | ₹400 comparison and greedy lanes | Both strategies use the same inventory and ₹400 budget. Greedy assigns both parts to one laptop. It proposes one restoration at ₹400. |
| 1:54–2:11 | Optimized lanes and live replay | CP-SAT proposes two restorations for the same ₹400. The keyboard goes to DEMO-02 and the battery goes to DEMO-03. Every donor part can be used only once. |
| 2:11–2:20 | Changed budget | At ₹180 the app recomputes and both strategies propose one restoration. |
| 2:20–2:40 | Saved report and graph | Next.js connects to FastAPI. Deterministic rules evaluate eligibility and OR-Tools plans the transfers. The report retains the original inventory, strategy comparison, costs and evidence. |
| 2:40–2:50 | Saved comparison | The demo shows proposed recoveries with synthetic data. A real workshop pilot can measure the physical repairs and reuse the proposals lead to. |

# Voice Copilot

The shared voice panel supports opening workspace routes with `open <section>` and reading the current page name. In the SecondLife workflow, say or type these commands.

| Action | Example |
| --- | --- |
| Select a catalogue device | `Select ThinkPad T480` |
| Add or remove a symptom | `Select charging problems`, `Remove overheating` |
| Read the current question | `Read question` |
| Move between steps | `Next step`, `Previous step` |
| Explain a saved result | `Explain results` |

Navigation uses the same validation as the buttons. Voice and typed commands cannot save a final result or register a donor. Use the visible controls to confirm those actions. The result explanation reads the stored recommendation from the deterministic API rules.

Voice input requires a secure context, browser support and permission. The browser may send audio to its speech service. PartLoop transmits and stores neither audio nor transcripts. Forms and typed commands remain available when browser speech is unavailable.

Context-aware conversation and authenticated access to shared workspace records remain planned.

## Recovery Lab commands

| Action | Example |
| --- | --- |
| Inspect an asset | Inspect device DEMO-07 |
| Select a part | Select component keyboard |
| Read selected relationship evidence | Read compatibility |
| Propose a budget | Set budget 400 |
| Read an outcome | Explain recovery plan |
| Read the greedy comparison | Explain baseline |

A proposed budget requires the on-screen confirmation control. Copilot cannot execute the solver, register or remove assets, reset demo data or confirm physical transfers. Browser recognition and typed input use the same command handler.

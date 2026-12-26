# PartLoop development instructions

PartLoop is a GenHacks 2026 electronics circularity product. SecondLife assesses a single device through identification, troubleshooting, parts exploration, repair economics and environmental context, with evidence-backed repair, reuse or recycle outcomes. Recovery Lab accepts multi-device inventory, evaluates part compatibility and proposes budget-constrained transfers and reporting. The shared Voice Copilot helps users navigate and explain verified application state hands-free.

## Architecture and conventions

- Keep Next.js App Router and TypeScript under `apps/web`, FastAPI and SQLAlchemy under `apps/api`, and versioned specifications under `docs`. Use SQLite locally, Alembic when evolving persistent schemas, SVG for original diagrams, React Flow for compatibility graphs and OR-Tools for optimization.
- Use server components by default and client components for browser APIs and interaction. Keep secrets and external service credentials server-side. Validate every external input and make expected failure states explicit.
- Keep API routes, persistence and domain rules separate. Use typed request/response contracts and stable error codes. Apply foreign keys, unique constraints and atomic writes where applicable.
- Preserve working routes, contracts and functionality. When changes require migration, validate existing records and provide a forward path.

## Design and accessibility

- Follow `docs/DESIGN_SYSTEM.md`. Use white backgrounds, restrained blue actions, green verification and recovery states, neutral borders, and original or licensed electronics imagery. Label illustrative hardware imagery. Avoid copying iFixit branding or page layouts.
- Use semantic landmarks, keyboard-accessible controls, visible focus, status announcements, reduced-motion support and layouts that work on narrow screens.
- Use concise task-specific copy and honest empty states. Never show fabricated results, benchmarks, compatibility, savings or environmental metrics.

## Evidence and safety

- Compatibility is always `VERIFIED`, `INCOMPATIBLE` or `UNKNOWN`. Visual similarity, approximate labels and absent evidence never establish compatibility. Record source, model/revision, decision rationale and verification date.
- Only verified, eligible components can enter a transfer plan. AI and voice explanations cannot override deterministic decisions, constraints or safety gates.
- Use verified repair sources and distinguish observed symptoms from conclusions. Hazardous battery or electrical conditions must stop the workflow and present reviewed safety guidance. Never improvise repair procedures.
- Mic access is opt-in. Do not persist audio or transcripts without a defined need and explicit consent. Treat a voice transcript as input, never as authority to execute irreversible actions.

## Testing and phases

- Run frontend lint, type checks and a production build, and run API tests. Exercise edited routes on mobile and desktop and verify real UI/API integration. Add regression cases for evidence and safety gates, persistence and solver constraints as those features ship.
- Phase 1 establishes the documented scaffold, health integration and shared voice controls. Phase 2 adds catalogue, assessment, safety, donor handover and constrained voice commands. Phase 3 adds inventory, passports, evidence-backed compatibility, optimization and recovery reports. Phase 4 starts with high-fidelity visual references and the UI overhaul plan, then revisits contextual assistance.
- Update `docs/PROGRESS.md` after every phase with implemented work, actual validation commands/results, decisions, and outstanding items. Keep planned features separate and claim only checks you ran.

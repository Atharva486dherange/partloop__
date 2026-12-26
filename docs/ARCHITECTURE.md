# Architecture

## Implemented

- `apps/web` is a Next.js App Router and TypeScript workspace. Public content and route structure use server components. The SecondLife wizard, component explorer, donor list, status and speech controls use client components.
- The web app calls same-origin Next.js route handlers for health and resource APIs. These forward a bounded set of requests to FastAPI, with timeouts and a server-only upstream URL.
- Public device search and device detail render on the Next.js server using the same FastAPI catalogue as SecondLife. Device and symptom links prefill valid choices while the assessment still collects the machine type and safety observations.
- The landing page reads a solver-generated preview of the bundled synthetic fixture from FastAPI. The preview runs without a workspace database write. The corresponding full optimizer run uses the selected workspace inventory and stores a plan snapshot.
- SecondLife stores unfinished answers in the current browser tab. A resumed draft rechecks safety before technical guidance. Saving evaluates the record in FastAPI and clears the draft from the tab.
- `apps/api/partloop` separates settings, readiness, catalogue validation, typed rules, persistence and API routes. SQLAlchemy owns SQLite connections, with foreign keys enabled.
- The catalogue is data checked at startup. The SecondLife rules distinguish source verification, user-reported component condition and unknown transfer compatibility. Saved evaluations and donor snapshots are persisted in SQLite independently of the browser.
- The shared voice panel delegates a limited command set to the current workflow. Actions that save results or hand over donor inventory use explicit user controls.

## Phase 3 services and next extensions

| Domain | Responsibility |
| --- | --- |
| devices and components | Additional exact configurations, versioned catalogue evidence and physical part instances |
| compatibility | Exact T480 FRU rules and a React Flow explorer. Expand scope only with reviewed evidence |
| optimization | CP-SAT and deterministic greedy allocation sharing one set of hard constraints |
| reporting | Saved inputs, plan comparison, export and separate physical confirmation |
| voice | Additional authorized context and constrained assistance |

An additive Alembic migration owns Recovery Lab tables. Keep older records intact and introduce an explicit migration for future table changes. Require account isolation and retention rules before a shared or public deployment.

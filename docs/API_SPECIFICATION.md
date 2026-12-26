# API specification

## System

The FastAPI service exposes `GET /health`, `GET /docs` and `GET /openapi.json`. A successful health check reports the service and database as reachable. The web `GET /api/health` handler normalizes success or returns 503. Browser catalogue and assessment calls use the same-origin `/api/partloop` proxy. Upstream location stays server-side.

## SecondLife and donor inventory

| Method and path | Behavior |
| --- | --- |
| `GET /v1/devices?q=` | Search catalogue by manufacturer, model or machine type |
| `GET /v1/devices/{slug}` | Device, possible variants, sources and a component list |
| `GET /v1/devices/{slug}/components` | Component specifications and source references |
| `POST /v1/safety-screen` | Evaluate `safety_checked` and `hazards` as clear, pending or blocked |
| `POST /v1/repair-economics` | Compare integer minor-unit input costs and estimated added months |
| `POST /v1/assessments` | Create an assessment and return its UUID and stored answers |
| `GET /v1/assessments/{uuid}` | Reload answers, evaluation and donor registration status |
| `PUT /v1/assessments/{uuid}` | Replace answers and invalidate the existing evaluation |
| `POST /v1/assessments/{uuid}/evaluate` | Evaluate persisted answers and save findings, reasoning, safety and any comparison |
| `POST /v1/assessments/{uuid}/donor` | Register one donor on explicit `{"confirmed":true}`. Retries return the existing snapshot |
| `GET /v1/recovery/donors` | List the local workspace donor inventory |

Pydantic schemas and enumerations are published in OpenAPI. Known errors use `code` and `message`, with optional field-level validation details. Unknown records return 404. Incomplete evaluation returns 422. Blocked handovers, unevaluated handovers and edits to registered assessments return 409. The write proxy requires same-origin browser requests and JSON for submitted answers.

## Planned

A shared deployment will require authentication, workspace ownership and retention rules. The current API serves a local trusted workspace.

## Recovery Lab

All routes below are prefixed with /v1/recovery. The browser forwards them via the same-origin PartLoop proxy. Live and demo inventory are isolated. Requests that accept scenario default to live.

| Method and path | Behavior |
| --- | --- |
| GET /inventory, GET /inventory/{asset} | List active assets and current component positions or retrieve one device |
| POST /inventory, PUT /inventory/{asset} | Register or update an asset and its positions. Existing passport IDs identify positions being edited |
| DELETE /inventory/{asset} | Archive with confirmed=true. IDs and transfer history remain available |
| POST /import/{assessment} | Import the cleared, completed SecondLife handover into live inventory. Retry returns the same asset |
| GET /passports/{part} | Return physical part identity, current position, test evidence, provenance and transfer history |
| POST /compatibility | Evaluate source_id and slot_id for the supplied scenario and return state, reason and source links |
| GET /graph | Return assets, positions and evaluated relationships. Optional plan_id retrieves the input graph of a saved plan |
| POST /baseline | Run greedy allocation for scenario and budget_minor without saving a plan |
| POST /plans | Run CP-SAT and greedy comparison, validate the allocation and save an initial inventory snapshot |
| GET /plans, GET /plans/{plan} | List saved plans for one scenario or retrieve a plan by ID |
| GET /reports/{plan} | Return the full report JSON including solver metadata, initial inventory, evidence and recorded completion |
| POST /plans/{plan}/confirm | Atomically record all listed transfers after explicit confirmation. A changed snapshot returns 409 |
| POST /demo/reset | Replace demo inventory with the 12-asset scenario after confirmation. Saved reports and live inventory persist |
| GET /demo/preview | Compare the two strategies at a ₹400 budget using the bundled synthetic fixture. Does not read or write workspace inventory or save a plan |

Inventory creates automatically assign UUIDs. Asset tags are assigned by the operator and are unique within the live or demo scenario. The browser expresses costs in INR and sends integer minor units. Empty plans are supported, and a plan without transfers cannot be confirmed.

New plan snapshots include `compatibility_summary` with the counts of verified, unknown, incompatible and eligible relationships at planning time. A verified relationship can still be ineligible because of condition, test status, safety, or recipient requirements. Older saved plans can omit these counts.

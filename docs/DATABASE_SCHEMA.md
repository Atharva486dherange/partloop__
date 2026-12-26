# Database schema

## Phase 2 persistence

| Table | Fields and constraints |
| --- | --- |
| secondlife_assessments | UUID primary key; validated answer JSON; optional saved evaluation JSON; update timestamp |
| recovery_donors | Assessment UUID as primary key and foreign key; device and component snapshots; registration timestamp |

The catalogue is a source-controlled JSON file under `data`. The API validates IDs and source references on startup. It stores human-entered assessment answers and donor snapshots in SQLite. Donor registration is idempotent. SQLite write transactions serialize updates, evaluations and registrations for consistent snapshots.

The startup initializer adds these two tables when absent, preserving existing schemas and rows. A restart test opens a Phase 1 file, adds the new tables, checks the original rows, and then reloads Phase 2 records. Use explicit Alembic migrations before modifying existing table layouts.

## Existing foundation tables

| Table | Fields and constraints |
| --- | --- |
| devices | Integer primary key; unique manufacturer, model and revision |
| components | Integer primary key; device foreign key; unique part number within a device |
| assessments | Integer primary key; optional device foreign key; reported symptoms |
| compatibility_decisions | Integer primary key; source component and target device; unique pair; status, evidence, rationale and timestamp |

Foreign keys are enabled for SQLite connections. Compatibility defaults to `UNKNOWN`. A decisive state requires a nonblank evidence URL and rationale, and a review timestamp. Future eligibility checks must validate evidence and review authority independently of this database constraint.

## Phase 3 inventory and plans

| Table | Purpose |
| --- | --- |
| recovery_assets | UUID, scenario and unique tag, optional unique SecondLife origin, active status, role, clearance, machine type and configuration |
| recovery_passports | UUID, source and current asset foreign keys, active status, exact-part evidence, position and condition, independent-test attestation and transfer history |
| recovery_plans | UUID, scenario, timestamp, immutable initial inventory and computed outcomes, optional completion timestamp |
| partloop_recovery_version | Alembic revision tracking for the Phase 3 tables |

The additive migration leaves existing tables and rows in place. Inventory writes, imports, demo reset and confirmation use immediate SQLite transactions. Confirmation checks the stored snapshot against the current active inventory and checks transfer eligibility again. It moves passports without replacing physical IDs. The destination's former slot record is archived. Reports retain their original snapshots. Reset archives the old demo and creates fresh asset and passport IDs, making an older plan stale for execution.

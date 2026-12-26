# PartLoop

PartLoop helps people decide what to do with a failing laptop and helps repair teams find which working components can bring other laptops back into service. It was built for GenHacks 2026.

A laptop can be unusable while many of its parts still work. PartLoop connects guided troubleshooting with evidence-based decisions about which parts could help restore other devices.

- **Device directory and SecondLife** identify the reviewed Lenovo ThinkPad T480 family, guide users through symptoms and safety checks, and save a repair, reuse, inspection or recycling recommendation. An unfinished assessment can resume in the same tab, with the safety check required again. A cleared device can be explicitly handed over as a donor.
- **Recovery Lab** records assets, component passports and evidence. Its graph distinguishes verified, unknown and incompatible relationships. OR-Tools CP-SAT and a deterministic greedy baseline use the same inventory, costs and eligibility constraints.
- **Recovery reports** preserve the original inventory snapshot and proposed transfers and support JSON export. Operators can separately record work after confirming it.

The landing page introduces the workflows through a scroll-linked hardware teardown and a recovery comparison computed by the existing solver.

[Live application screenshots](docs/submission/README.md)

## Deploy the demo

Use [the Render deployment guide](docs/submission/DEPLOYMENT.md) to host the Next.js app and FastAPI together. The application uses SQLite, so the demo requires no separate database service. Use the synthetic dataset in public demos.

## Run locally

Use Node.js 24 LTS and Python 3.14 for the verified Windows setup.

```powershell
npm ci
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r apps/api/requirements-dev.txt
```

Start FastAPI and Next.js in separate terminals.

```powershell
.\.venv\Scripts\python.exe -m uvicorn partloop.main:app --app-dir apps/api --host 127.0.0.1 --port 8000 --reload
```

```powershell
npm run dev
```

Open [PartLoop](http://localhost:3000), [API health](http://127.0.0.1:8000/health) or [API documentation](http://127.0.0.1:8000/docs). On macOS or Linux use `.venv/bin/python` in place of `.\.venv\Scripts\python.exe`.

The default SQLite database is created under `data/`. See [the environment sample](.env.example) for API overrides. To change the server-to-server connection, set `PARTLOOP_API_URL` in `apps/web/.env.local`.

## Try the recovery simulation

1. Open [the optimizer](http://localhost:3000/recovery/optimizer?scenario=demo) and select **Load demo** for a new database.
2. Enter **400** and select **Generate recovery plan**. In the 12-asset synthetic fixture, greedy proposes one restoration and PartLoop proposes two. Both estimate ₹400 in expenditure.
3. Select each strategy to inspect the proposed transfers. Change the budget to **180** and generate a new plan. Both strategies propose one restoration at that budget.
4. Open the saved report to see its inputs, eligibility evidence and costs. Export the JSON to retain the snapshot.

The 12 assets, their condition and test records, and prices are synthetic. Hardware images are illustrative. The comparison measures proposed restorations in this fixture. [Dataset](docs/DATASET.md) · [Limitations](docs/LIMITATIONS.md)

## Architecture and verification

Next.js and TypeScript render the public site and workspaces. FastAPI validates requests and runs deterministic decision rules. SQLAlchemy, Alembic and SQLite persist assessments, inventory and plan snapshots. React Flow renders the compatibility graph, and OR-Tools CP-SAT finds constrained allocations. [Architecture](docs/ARCHITECTURE.md) · [Optimizer](docs/OPTIMIZATION_ENGINE.md) · [Progress](docs/PROGRESS.md)

```powershell
npm run lint
npm run typecheck
npm run build
$env:PYTHONPATH = 'apps/api'
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
npm install --prefix verification playwright-core
node scripts/browser-smoke.cjs --responsive
```

The browser smoke test uses localhost, a fresh Chrome profile and a temporary database. Keep ports 3000 and 8000 free. Set `PARTLOOP_TEST_PYTHON` or `PARTLOOP_TEST_CHROME` if your executables are in different locations. Captures are written to `verification/final`. The release passed all 25 API tests and browser checks at 360, 390, 768, 1024 and 1440px.

PartLoop supports a local, trusted workspace. See the [production preview](docs/submission/DEPLOYMENT.md) for local startup and [the final execution log](docs/FINAL_EXECUTION_PROGRESS.md) for release checkpoints.

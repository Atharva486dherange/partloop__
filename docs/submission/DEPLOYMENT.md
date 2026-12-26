# Deploy PartLoop

The repository root includes a [Render Blueprint](../../render.yaml) and a [Dockerfile](../../Dockerfile) for the full app. Render serves Next.js from a public HTTPS URL. FastAPI listens inside the same container, and Render checks that the frontend can reach the API and its SQLite database through `/api/health`.

1. Commit the release and push it to [the PartLoop repository](https://github.com/Atharva486dherange/partloop_).
2. In Render, select **New → Blueprint**, connect the repository, and select the branch containing `render.yaml`.
3. After Render reports that the service is live, open its HTTPS URL. Check `/api/health`, search for `20L5`, and open `/recovery/optimizer?scenario=demo`. Load the synthetic demo and generate a plan at ₹400. Confirm that greedy proposes one restoration and PartLoop proposes two.

The free service is suitable for a disposable demo. Visitors share one workspace and can change its data. Use the synthetic fixture, keep real device and personal records out of the public demo, and expect saved changes to reset when Render replaces or restarts the instance. A persistent disk requires a paid service. Verify the first hosted build and deployment before sharing its URL. [Render Blueprints](https://render.com/docs/blueprint-spec) · [Render Free instances](https://render.com/docs/free)

## Local production preview

The verified local preview runs the production Next.js build and the existing FastAPI service on one machine. Start each command in its own terminal from the repository root after installing dependencies from the README.

```powershell
npm run build
```

```powershell
.\.venv\Scripts\python.exe -m uvicorn partloop.main:app --app-dir apps/api --host 127.0.0.1 --port 8000
```

```powershell
npm run start --workspace @partloop/web -- --hostname 127.0.0.1
```

Verify the local health response, catalogue and synthetic optimizer before recording. The Next.js server connects to FastAPI using `PARTLOOP_API_URL`, which defaults to `http://127.0.0.1:8000`. Saved data needs a persistent SQLite path writable by FastAPI. The application currently shares inventory and write operations within a trusted workspace. Hosting and public app access are pending a destination and an access model.

The frozen release was built successfully and exercised in an isolated localhost browser session with a fresh database. The run verified application routing, local assets, API availability, fixture loading, plan generation and report export. See [final execution progress](../FINAL_EXECUTION_PROGRESS.md).

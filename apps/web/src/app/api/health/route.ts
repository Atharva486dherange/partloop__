const unavailable = () => Response.json(
  { status: "unavailable" },
  { status: 503, headers: { "Cache-Control": "no-store" } },
);

export async function GET() {
  try {
    const base = process.env.PARTLOOP_API_URL ?? "http://127.0.0.1:8000";
    const health = await fetch(`${base.replace(/\/$/, "")}/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    });
    if (!health.ok) return unavailable();
    const body = await health.json();
    if (body?.service !== "partloop-api" || body?.status !== "ok" || body?.database !== "reachable") {
      return unavailable();
    }
    return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return unavailable();
  }
}

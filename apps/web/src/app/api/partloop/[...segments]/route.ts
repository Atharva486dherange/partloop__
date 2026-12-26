const publicPaths = [
  /^devices(?:\/[a-z0-9-]+(?:\/components)?)?$/,
  /^assessments(?:\/[a-fA-F0-9-]{36}(?:\/(?:evaluate|donor))?)?$/,
  /^(?:safety-screen|repair-economics|recovery\/donors)$/,
  /^recovery\/(?:graph|compatibility|baseline|demo\/reset)$/,
  /^recovery\/(?:inventory|plans)(?:\/[a-f0-9-]{36}(?:\/confirm)?)?$/,
  /^recovery\/(?:passports|reports|import)\/[a-f0-9-]{36}$/,
];

type Context = { params: Promise<{ segments: string[] }> };

async function forward(request: Request, context: Context) {
  const path = (await context.params).segments.join("/");
  if (!publicPaths.some((pattern) => pattern.test(path))) {
    return Response.json({ code: "not_found", message: "Endpoint not found." }, { status: 404 });
  }

  const incoming = new URL(request.url);
  const writing = request.method !== "GET";
  const origin = request.headers.get("origin");
  const host = request.headers.get("host") ?? incoming.host;
  const sameOrigin = origin === "http://" + host || origin === "https://" + host;
  if (writing && origin && !sameOrigin) {
    return Response.json({ code: "origin_denied", message: "Use the PartLoop app to submit changes." }, { status: 403 });
  }
  const headers = new Headers({ Accept: "application/json" });
  let body: string | undefined;
  if (writing && request.headers.get("content-type")?.split(";")[0] === "application/json") {
    headers.set("Content-Type", "application/json");
    body = await request.text();
  } else if (writing && !path.endsWith("/evaluate")) {
    return Response.json({ code: "invalid_content_type", message: "Send JSON to this endpoint." }, { status: 415 });
  }

  try {
    const api = process.env.PARTLOOP_API_URL ?? "http://127.0.0.1:8000";
    const upstream = await fetch(`${api.replace(/\/$/, "")}/v1/${path}${incoming.search}`, {
      method: request.method, headers, body, cache: "no-store", signal: AbortSignal.timeout(6500),
    });
    return new Response(upstream.body, {
      status: upstream.status,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json({ code: "service_unavailable", message: "The PartLoop API is unavailable. Try again." }, { status: 503 });
  }
}

export { forward as GET, forward as POST, forward as PUT, forward as DELETE };

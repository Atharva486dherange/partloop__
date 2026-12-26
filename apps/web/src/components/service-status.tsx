"use client";

import { useEffect, useState } from "react";

type Status = "checking" | "ok" | "unavailable";
const labels = {
  checking: "Checking API",
  ok: "API connected",
  unavailable: "API unavailable",
};

export function ServiceStatus() {
  const [status, setStatus] = useState<Status>("checking");
  const [checks, setChecks] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function check() {
      try {
        const response = await fetch("/api/health", { signal: controller.signal, cache: "no-store" });
        const health = await response.json();
        if (!controller.signal.aborted) {
          setStatus(response.ok && health.status === "ok" ? "ok" : "unavailable");
        }
      } catch {
        if (!controller.signal.aborted) setStatus("unavailable");
      }
    }
    void check();
    return () => controller.abort();
  }, [checks]);

  return (
    <div className="service-status">
      <span role="status"><i data-state={status} />{labels[status]}</span>
      {status === "unavailable" && (
        <button type="button" onClick={() => { setStatus("checking"); setChecks(checks + 1); }}>Retry</button>
      )}
    </div>
  );
}

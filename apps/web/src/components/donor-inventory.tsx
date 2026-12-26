"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ClipboardList } from "lucide-react";
import { errorMessage, partloopFetch, type Donor } from "@/lib/secondlife";

export function DonorInventory() {
  const [donors, setDonors] = useState<Donor[] | null>(null);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    partloopFetch<Donor[]>("recovery/donors", { signal: controller.signal })
      .then((records) => { if (!controller.signal.aborted) setDonors(records); })
      .catch((error) => { if (!controller.signal.aborted) setError(errorMessage(error)); });
    return () => controller.abort();
  }, [reload]);

  return <>
    <h1>Inventory</h1>
    <p className="lede">Review devices registered for possible component recovery.</p>
    {error && <>
      <p role="alert" className="form-error">{error}</p>
      <button className="button secondary" type="button" onClick={() => { setError(""); setReload(reload + 1); }}>Try again</button>
    </>}
    {!donors && !error && <p className="step-intro" role="status">Loading donor devices…</p>}
    {donors?.length === 0 && <div className="empty-state">
      <ClipboardList size={28} aria-hidden="true" />
      <h2>No donor devices yet</h2><p>You can register a donor from a completed SecondLife assessment.</p>
      <Link className="text-link" href="/secondlife/assessment">Start an assessment</Link>
    </div>}
    {donors?.map((donor) => <details className="donor-record" key={donor.assessment_id}>
      <summary><strong>{donor.device.manufacturer} {donor.device.model}</strong> · {donor.variant ?? "Unknown machine type"} · {donor.components.length} component records</summary>
      <p>Catalogue verification is documented. Transfer compatibility is unknown for these parts.</p>
      <ul className="findings-list">
        {donor.components.map((part) => <li key={part.id}>
          <strong>{part.name}</strong>
          <span>{part.condition.toLowerCase()}</span>
          {part.user_reported_evidence && <p>User-reported test: {part.user_reported_evidence}</p>}
        </li>)}
      </ul>
      <Link className="text-link" href={`/secondlife/results?id=${donor.assessment_id}`}>View originating assessment</Link>
    </details>)}
  </>;
}

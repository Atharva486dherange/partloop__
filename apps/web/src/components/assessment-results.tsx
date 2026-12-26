"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, ClipboardList } from "lucide-react";
import { deviceVisual } from "@/lib/device-catalogue";
import { SafetyNotice } from "./assessment-wizard";
import { ComponentExplorer } from "./component-explorer";
import { useCopilotCommands } from "./copilot-context";
import {
  actionLabels, currencyLabel, errorMessage, partloopFetch, saveJson, symptomOptions,
  type Assessment, type Device, type Donor,
} from "@/lib/secondlife";

export function AssessmentResults() {
  const id = useSearchParams().get("id");
  const [loaded, setLoaded] = useState<{ id: string; assessment: Assessment; device: Device } | null>(null);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [confirmed, confirm] = useState(false);
  const [registered, register] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [handoverError, setHandoverError] = useState("");
  const data = loaded?.id === id ? loaded : null;
  const result = data?.assessment.result;

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    const options = { signal: controller.signal };
    async function load() {
      try {
        const assessment = await partloopFetch<Assessment>(`assessments/${id}`, options);
        const device = await partloopFetch<Device>(`devices/${assessment.answers.device_id}`, options);
        if (!controller.signal.aborted && id) setLoaded({ id, assessment, device });
      } catch (error) {
        if (!controller.signal.aborted) setError(errorMessage(error));
      }
    }
    void load();
    return () => controller.abort();
  }, [id, reload]);

  useCopilotCommands((command) => {
    if (command === "explain results" || command === "read result" || command === "read results") {
      if (!result) return { feedback: "There is no evaluated assessment open." };
      const text = actionLabels[result.action] + ". " + result.explanation;
      return { feedback: text, read: text };
    }
  });

  async function handover() {
    if (!id || !confirmed || submitting) return;
    setSubmitting(true);
    setHandoverError("");
    try {
      await saveJson<Donor>(`assessments/${id}/donor`, { confirmed: true });
      register(id);
    } catch (error) {
      setHandoverError(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  if (!id) return (
    <><h1>Results</h1><div className="empty-state">
      <ClipboardList size={28} aria-hidden="true" /><h2>No assessment selected</h2>
      <p>Open a saved results link or complete a device assessment.</p>
      <Link href="/secondlife/assessment" className="text-link">Start an assessment <ArrowRight size={16} aria-hidden="true" /></Link>
    </div></>
  );
  if (error) return (
    <><h1>Results</h1><p role="alert" className="form-error">{error}</p>
      <button className="button secondary" type="button" onClick={() => { setError(""); setReload(reload + 1); }}>Try again</button></>
  );
  if (!data) return <><h1>Results</h1><p className="lede" role="status">Loading saved results…</p></>;
  if (!result) return (
    <><h1>Results</h1><p className="lede">This assessment is saved as a draft.</p>
      <Link className="text-link" href={`/secondlife/assessment?id=${id}`}>Continue assessment <ArrowRight size={16} aria-hidden="true" /></Link></>
  );

  const { device, assessment } = data;
  const economics = result.economics;
  const safe = result.safety.status === "CLEAR";
  const handedOver = assessment.donor_registered || registered === id;
  const symptoms = symptomOptions.filter(([code]) => assessment.answers.symptoms.includes(code)).map(([, label]) => label);
  const money = (value: number) => economics ? currencyLabel(value, economics.currency) : "";

  return (
    <div className="assessment-results">
      <h1>Results</h1>
      <div className="result-device">
        <Image src={deviceVisual(device)} width={136} height={92} alt={`Illustrative ${device.manufacturer} ${device.model}`} />
        <div><h2>{device.manufacturer} {device.model}</h2>
          <p>{assessment.answers.variant ? `Machine type ${assessment.answers.variant}` : "Machine type unspecified"}</p>
          <p>Catalogue verified <time dateTime={device.verified_on}>{device.verified_on}</time></p>
        </div>
      </div>

      <section className={safe ? "recommendation" : "result-section"}>
        <p className="eyebrow"><span /> Recommended next action</p>
        <h2>{actionLabels[result.action]}</h2>
        {safe ? <p>{result.explanation}</p> : <SafetyNotice safety={result.safety} />}
      </section>

      <section className="result-section">
        <h2>Assessment summary</h2>
        <p><strong>Reported symptoms</strong> {symptoms.length ? symptoms.join(", ") : "None recorded"}</p>
        {safe && <p><strong>Safety screening</strong> {result.safety.message}</p>}
      </section>
      {safe && <>
        <section className="result-section">
          <h2>Component findings</h2>
          <p>Suspected areas reflect your observations. Test results and evidence are user-reported.</p>
          <ul className="findings-list">
            {result.findings.map((finding) => {
              const part = device.components.find(({ id }) => id === finding.component_id);
              return <li key={finding.component_id}>
                <strong>{part?.name ?? finding.component_id}</strong>
                <span>{finding.suspected ? "Suspected area · untested" : finding.condition.toLowerCase()}</span>
                {finding.user_reported_evidence && <p>{finding.user_reported_evidence}</p>}
              </li>;
            })}
          </ul>
          <ComponentExplorer device={device} findings={result.findings} />
        </section>

        {economics && <section className="result-section">
          <h2>Repair economics</h2>
          <p>Calculated from your estimates. The repair threshold is {economics.repair_max_percent}% of replacement cost.</p>
          <dl className="economics-grid">
            <div><dt>Estimated repair cost</dt><dd>{money(economics.repair_minor)}</dd></div>
            <div><dt>Estimated replacement cost</dt><dd>{money(economics.replacement_minor)}</dd></div>
            <div><dt>{economics.upfront_savings_minor < 0 ? "Extra upfront cost to repair" : "Estimated upfront repair savings"}</dt><dd>{money(Math.abs(economics.upfront_savings_minor))}</dd></div>
            <div><dt>Repair per added month</dt><dd>{money(economics.repair_minor_per_month)}</dd></div>
          </dl>
          <p>Assumes {economics.additional_months} additional month{economics.additional_months === 1 ? "" : "s"} of useful life after repair.</p>
        </section>}

        <section className="result-section">
          <h2>Repair resources</h2>
          <ul className="source-list">
            {Object.values(device.sources).map((source) => <li key={source.url}><a href={source.url}>{source.title}</a></li>)}
          </ul>
        </section>

        <section className="result-section handover">
          <h2>Recovery Lab handover</h2>
          {handedOver ? <p role="status">
            Device registered. <Link href="/recovery/inventory">Open Recovery Lab inventory</Link>
          </p> : <>
            <p>Register this laptop as a possible donor. Components retain their reported test status and their transfer compatibility remains unknown.</p>
            <label className="confirm-handover"><input type="checkbox" checked={confirmed} disabled={submitting}
              onChange={(event) => confirm(event.target.checked)} /> I confirm this device can be registered as a donor.</label>
            <button className="button primary" type="button" disabled={!confirmed || submitting} onClick={() => void handover()}>
              {submitting ? "Registering…" : "Register donor device"}
            </button>
            {handoverError && <p className="form-error" role="alert">{handoverError}</p>}
          </>}
        </section>
      </>}
      {!handedOver && <Link className="text-link" href={`/secondlife/assessment?id=${id}`}>Review saved answers <ArrowRight size={16} aria-hidden="true" /></Link>}
      <Link className="text-link new-assessment" href="/secondlife/assessment">Start a new assessment <ArrowRight size={16} aria-hidden="true" /></Link>
    </div>
  );
}

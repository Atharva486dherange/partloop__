"use client";

import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BatteryCharging, CircleCheck, HardDrive, Keyboard, Monitor, Search, ShieldAlert, Thermometer, Timer, Wifi } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { ComponentExplorer } from "./component-explorer";
import { useCopilotCommands } from "./copilot-context";
import { deviceVisual } from "@/lib/device-catalogue";
import {
  errorMessage, hazardOptions, initialAnswers, observationOptions, partloopFetch, saveJson, symptomOptions,
  type Answers, type Assessment, type Device, type DeviceSummary, type Estimate, type PartTest, type Safety,
} from "@/lib/secondlife";

const steps = ["Device", "Symptoms", "Safety", "Components", "Economics", "Review"];
const questions = [
  "Which laptop are you assessing?", "What are you noticing?", "Are there any warning signs?",
  "Which components should be reviewed?", "What are your cost estimates?", "What would you like to do with this laptop?",
];
const emptyEstimates = { currency: "INR", repair: "", replacement: "", months: "" };
type AssessmentDraft = { answers: Answers; estimates: typeof emptyEstimates; step: number };

function readDraft(key: string): AssessmentDraft | null {
  try {
    const draft = JSON.parse(sessionStorage.getItem(key) ?? "null") as AssessmentDraft | null;
    return draft?.answers?.device_id && Number.isInteger(draft.step) && draft.estimates ? draft : null;
  } catch {
    return null;
  }
}

function clearDraft(key: string) {
  try { sessionStorage.removeItem(key); } catch { /* Storage can be unavailable. */ }
}
const symptomIcons = {
  charging: BatteryCharging, display: Monitor, performance: Timer, overheating: Thermometer,
  storage: HardDrive, keyboard: Keyboard, wireless: Wifi, none: CircleCheck,
};
const relatedObservations: Partial<Record<string, string[]>> = {
  charging: ["battery_runtime", "charger_disconnects"], display: ["external_display_works"],
  performance: ["memory_error", "drive_missing"], overheating: ["fan_noise"],
  storage: ["drive_missing"], keyboard: ["keyboard_keys"], wireless: ["wifi_missing"],
};

function toMinor(value: string) {
  if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(value)) return NaN;
  const [whole, fraction = ""] = value.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

function toggle(values: string[], key: string) {
  return values.includes(key) ? values.filter((value) => value !== key) : [...values, key];
}

export function SafetyNotice({ safety }: { safety: Safety }) {
  return (
    <section className="safety-notice" role="alert">
      <ShieldAlert size={22} aria-hidden="true" />
      <div>
        <h3>Safety stop</h3>
        <p>{safety.message}</p>
        <ul className="source-list">
          {safety.sources.map((url) => (
            <li key={url}><a href={url} target="_blank" rel="noreferrer">{url.includes("lenovo.com") ? "Lenovo safety guidance" : "U.S. Fire Administration battery safety"}</a></li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function AssessmentWizard() {
  const router = useRouter();
  const params = useSearchParams();
  const reduced = useReducedMotion();
  const edit = params.get("id");
  const requestedDevice = params.get("device");
  const requestedSymptom = params.get("symptom");
  const draftKey = `partloop-assessment-v1:${requestedDevice ?? ""}:${requestedSymptom ?? ""}`;
  const savedId = useRef<string | null>(edit);
  const heading = useRef<HTMLHeadingElement>(null);
  const [answers, setAnswers] = useState<Answers>(initialAnswers);
  const [catalogue, setCatalogue] = useState<DeviceSummary[] | null>(null);
  const [device, setDevice] = useState<Device | null>(null);
  const [step, setStep] = useState(0);
  const [search, setSearch] = useState("");
  const [estimates, setEstimates] = useState(emptyEstimates);
  const [safety, setSafety] = useState<Safety | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);
  const [observationIndex, setObservationIndex] = useState(0);
  const [loadedDraftKey, setLoadedDraftKey] = useState("");
  const [resumed, setResumed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    async function load() {
      try {
        const [devices, existing] = await Promise.all([
          partloopFetch<DeviceSummary[]>("devices", options),
          edit ? partloopFetch<Assessment>(`assessments/${edit}`, options) : null,
        ]);
        if (controller.signal.aborted) return;
        if (existing?.donor_registered) {
          router.replace(`/secondlife/results?id=${existing.id}`);
          return;
        }
        const draft = edit ? null : readDraft(draftKey);
        const resume = draft && devices.some(({ id }) => id === draft.answers.device_id) ? draft : null;
        const activeDevice = existing?.answers.device_id ?? resume?.answers.device_id;
        const selected = activeDevice ? await partloopFetch<Device>(`devices/${activeDevice}`, options) : null;
        if (controller.signal.aborted) return;
        setCatalogue(devices);
        setDevice(selected);
        setLoadedDraftKey(draftKey);
        setResumed(!!resume);
        savedId.current = existing?.id ?? null;
        if (existing) {
          setAnswers(existing.answers);
          const costs = existing.answers.economics;
          if (costs) setEstimates({
            currency: costs.currency, repair: String(costs.repair_minor / 100),
            replacement: String(costs.replacement_minor / 100), months: String(costs.additional_months),
          });
        } else if (resume) {
          setAnswers({ ...resume.answers, safety_checked: false });
          setEstimates(resume.estimates);
          setSafety(null);
          setStep(Math.min(2, Math.max(0, resume.step)));
        } else {
          const preset = devices.find(({ id }) => id === requestedDevice);
          const symptom = symptomOptions.find(([id]) => id === requestedSymptom);
          setAnswers({ ...initialAnswers, device_id: preset?.id ?? "", symptoms: preset && symptom ? [symptom[0]] : [] });
          setStep(0);
          setSafety(null);
          setEstimates(emptyEstimates);
        }
        setLoading(false);
      } catch (error) {
        if (!controller.signal.aborted) {
          setLoadError(errorMessage(error));
          setLoading(false);
        }
      }
    }
    void load();
    return () => controller.abort();
  }, [draftKey, edit, reload, requestedDevice, requestedSymptom, router]);

  useEffect(() => {
    if (edit || loading || loadError || loadedDraftKey !== draftKey || !answers.device_id || step === 0) return;
    try { sessionStorage.setItem(draftKey, JSON.stringify({ answers, estimates, step } satisfies AssessmentDraft)); }
    catch { /* Assessment remains available when browser storage is disabled. */ }
  }, [answers, draftKey, edit, estimates, loadedDraftKey, loadError, loading, step]);

  function go(next: number) {
    if (next === 3) setObservationIndex(0);
    setStep(next);
    setError("");
    requestAnimationFrame(() => heading.current?.focus());
  }

  function selectDevice(id: string) {
    setError("");
    if (answers.device_id === id) return;
    setDevice(null);
    setAnswers({ ...initialAnswers, device_id: id });
    setSafety(null);
    setEstimates(emptyEstimates);
  }

  function selectSymptom(id: string) {
    setAnswers((previous) => ({ ...previous, symptoms: id === "none"
      ? (previous.symptoms.includes("none") ? [] : ["none"])
      : toggle(previous.symptoms.filter((value) => value !== "none"), id),
    }));
  }

  function setTest(id: string, test: PartTest | null) {
    setError("");
    setAnswers((previous) => {
      const tests = { ...previous.tests };
      if (test) tests[id] = test;
      else delete tests[id];
      return { ...previous, tests };
    });
  }

  async function finish() {
    setBusy(true);
    setError("");
    try {
      const saved = savedId.current
        ? await saveJson<Assessment>(`assessments/${savedId.current}`, answers, "PUT")
        : await saveJson<Assessment>("assessments", answers);
      savedId.current = saved.id;
      await saveJson<Assessment>(`assessments/${saved.id}/evaluate`, {});
      if (!edit) clearDraft(draftKey);
      router.push(`/secondlife/results?id=${saved.id}`);
    } catch (error) {
      setError(errorMessage(error));
      setBusy(false);
    }
  }

  async function advance() {
    if (busy || loading || loadError) return;
    if (step === 0) {
      if (!answers.device_id) { setError("Choose a laptop to continue."); return; }
      setBusy(true);
      try {
        if (device?.id !== answers.device_id) {
          setDevice(await partloopFetch<Device>(`devices/${answers.device_id}`));
        }
        go(1);
      } catch (error) {
        setError(errorMessage(error));
      } finally {
        setBusy(false);
      }
      return;
    }
    if (step === 1 && !answers.symptoms.length) {
      setError("Select a symptom or choose No symptoms observed.");
      return;
    }
    if (step === 2) {
      setBusy(true);
      try {
        const check = await saveJson<Safety>("safety-screen", {
          safety_checked: answers.safety_checked, hazards: answers.hazards,
        });
        setSafety(check);
        if (check.status === "CLEAR") go(3);
        if (check.status === "PENDING") setError(check.message);
        if (check.status === "BLOCKED") setError("");
      } catch (error) {
        setError(errorMessage(error));
      } finally {
        setBusy(false);
      }
      return;
    }
    if (step === 3 && Object.values(answers.tests).some(({ evidence }) => evidence.trim().length < 8)) {
      setError("Describe each independent test in at least eight characters, or clear its test result.");
      return;
    }
    if (step === 4) {
      const estimate: Estimate = {
        currency: estimates.currency, repair_minor: toMinor(estimates.repair),
        replacement_minor: toMinor(estimates.replacement), additional_months: Number(estimates.months),
      };
      if (!Number.isSafeInteger(estimate.repair_minor) || estimate.repair_minor > 100_000_000
        || !Number.isSafeInteger(estimate.replacement_minor) || estimate.replacement_minor <= 0
        || estimate.replacement_minor > 100_000_000 || !Number.isInteger(estimate.additional_months)
        || estimate.additional_months < 1 || estimate.additional_months > 240) {
        setError("Enter a repair cost of zero or more, a positive replacement cost and 1–240 additional months. Use up to two decimal places and amounts up to 1,000,000.");
        return;
      }
      setAnswers((previous) => ({ ...previous, economics: estimate }));
    }
    if (step === 5) { await finish(); return; }
    go(step + 1);
  }

  useCopilotCommands((command) => {
    if (command === "read question") return { feedback: questions[step], read: questions[step] };
    if (busy || loading || loadError) return { feedback: "Wait until this step is ready." };
    if (command === "next step") {
      if (step === 5 || (step === 2 && safety?.status === "BLOCKED")) return { feedback: "Use the results button to confirm that you want to save." };
      void advance();
      return { feedback: "Checking the current step." };
    }
    if (command === "previous step" || command === "go back") {
      if (step > 0) go(step - 1);
      return { feedback: step > 0 ? "Moved back one step." : "You are on the first step." };
    }
    if (step === 0 && command.startsWith("select ")) {
      const name = command.slice(7);
      const match = catalogue?.find(({ model, manufacturer }) => (
        name === model.toLowerCase() || name === `${manufacturer} ${model}`.toLowerCase()
      ));
      if (match) { selectDevice(match.id); return { feedback: `Selected ${match.model}.` }; }
    }
    if (step === 1 && (command.startsWith("select ") || command.startsWith("remove "))) {
      const label = command.slice(7);
      const match = symptomOptions.find(([id, title]) => id === label || title.toLowerCase() === label);
      if (match) {
        const remove = command.startsWith("remove ");
        if (answers.symptoms.includes(match[0]) === remove) selectSymptom(match[0]);
        return { feedback: `${match[1]} ${remove ? "removed" : "selected"}.` };
      }
    }
  });

  function setHazard(id: string) {
    setSafety(null);
    setError("");
    setAnswers((previous) => ({ ...previous, safety_checked: false, hazards: toggle(previous.hazards, id) }));
  }

  const filtered = catalogue?.filter(({ manufacturer, model, variants }) => search.toLowerCase().trim().split(/\s+/)
    .every((term) => `${manufacturer} ${model} ${variants.join(" ")}`.toLowerCase().includes(term)));
  const related = new Set(answers.symptoms.flatMap((symptom) => relatedObservations[symptom] ?? []));
  const guided = observationOptions.filter(([id]) => related.has(id));
  const currentObservation = guided[observationIndex];

  if (loading) return <><h1>Assessment</h1><p role="status" className="lede">Loading the verified catalogue…</p></>;
  if (loadError) return (
    <><h1>Assessment</h1><p role="alert" className="form-error">{loadError}</p>
      <button className="button secondary" type="button" onClick={() => {
        setLoading(true); setLoadError(""); setReload(reload + 1);
      }}>Try again</button></>
  );

  return (
    <div className="assessment-flow">
      <h1>Assessment</h1>
      {resumed && <div className="lab-filter-row" role="status">
        <p className="lab-note">Draft restored from this tab.</p>
        <button type="button" className="button secondary" disabled={busy} onClick={() => {
          clearDraft(draftKey);
          setLoading(true);
          setReload((value) => value + 1);
        }}>Start over</button>
      </div>}
      <ol className="assessment-progress" aria-label="Assessment progress">
        {steps.map((title, index) => <li key={title} aria-current={step === index ? "step" : undefined}
          data-complete={step > index}><span>{index + 1}</span>{title}</li>)}
      </ol>
      <section className="assessment-step" aria-labelledby="step-title" aria-busy={busy}>
        {step > 0 && device && <div className="assessment-device-context">
          <Image src={deviceVisual(device)} width={68} height={46} alt="" />
          <span><strong>{device.manufacturer} {device.model}</strong>{answers.variant ? `Machine type ${answers.variant}` : "Machine type unconfirmed"}</span>
          <button type="button" disabled={busy} onClick={() => go(0)}>Change device</button>
        </div>}
        <motion.div
          key={step}
          initial={reduced ? false : { opacity: 0.75, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16 }}
        >
        <h2 id="step-title" ref={heading} tabIndex={-1}>{questions[step]}</h2>

        {step === 0 && <>
          <label className="field"><span><Search size={15} aria-hidden="true" /> Search manufacturer or model</span>
            <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="e.g. Lenovo or T480" />
          </label>
          <fieldset className="device-options" disabled={busy}>
            <legend className="sr-only">Supported laptops</legend>
            {filtered?.map((entry) => <label className="device-option" key={entry.id}>
              <Image src={deviceVisual(entry)} width={162} height={119} alt="Illustrative device image" />
              <span><strong>{entry.manufacturer} {entry.model}</strong><small>{entry.variants.join(" / ")}</small><small>{entry.summary}</small></span>
              <input type="radio" name="device" checked={answers.device_id === entry.id} onChange={() => selectDevice(entry.id)} />
            </label>)}
            {!filtered?.length && <p role="status">No verified laptops match this search.</p>}
          </fieldset>
          {answers.device_id && (
            <label className="field">Machine type from the device label
              <select value={answers.variant ?? ""} onChange={(event) => setAnswers({ ...answers, variant: event.target.value || null })}>
                <option value="">I don&apos;t know</option>
                {catalogue?.find(({ id }) => id === answers.device_id)?.variants.map((variant) => <option key={variant}>{variant}</option>)}
              </select>
            </label>
          )}
        </>}
        {step === 1 && <fieldset className="choices symptom-choices" disabled={busy}>
          <legend className="step-intro">Select everything you&apos;ve observed.</legend>
          {symptomOptions.map(([id, title]) => {
            const Icon = symptomIcons[id];
            return <label key={id}><input type="checkbox" checked={answers.symptoms.includes(id)} onChange={() => selectSymptom(id)} />
              <Icon className="symptom-icon" size={21} aria-hidden="true" /><span className="symptom-label">{title}</span></label>;
          })}
        </fieldset>}
        {step === 2 && <>
          <fieldset className="choices" disabled={busy}>
            <legend className="step-intro">Check any signs you&apos;ve already noticed. Leave the laptop closed.</legend>
            {hazardOptions.map(([id, title]) => <label key={id}>
              <input type="checkbox" checked={answers.hazards.includes(id)} onChange={() => setHazard(id)} />{title}
            </label>)}
            <label><input type="checkbox" checked={answers.safety_checked} disabled={answers.hazards.length > 0}
              onChange={(event) => {
                setSafety(null);
                setError("");
                setAnswers({ ...answers, safety_checked: event.target.checked, hazards: [] });
              }} /> I haven&apos;t observed any of these warning signs.</label>
          </fieldset>
          {safety?.status === "BLOCKED" && <SafetyNotice safety={safety} />}
        </>}
        {step === 3 && device && <>
          {currentObservation && <fieldset className="choices observations" disabled={busy}>
            <legend className="step-intro">Record what you&apos;ve already observed. Leave it unchecked if you&apos;re unsure.</legend>
            <label>
              <input type="checkbox" checked={answers.observations.includes(currentObservation[0])}
                onChange={() => setAnswers({ ...answers, observations: toggle(answers.observations, currentObservation[0]) })} />
              {currentObservation[1]}
            </label>
            {guided.length > 1 && <div className="observation-nav">
              <button type="button" className="button secondary" disabled={observationIndex === 0}
                onClick={() => setObservationIndex(observationIndex - 1)}>Previous observation</button>
              <button type="button" className="button secondary" disabled={observationIndex === guided.length - 1}
                onClick={() => setObservationIndex(observationIndex + 1)}>Next observation</button>
            </div>}
          </fieldset>}
          <details className="observation-details"><summary>Other observations</summary>
            <fieldset className="choices observations" disabled={busy}>
              <legend className="sr-only">Additional observations</legend>
              {observationOptions.filter(([id]) => !related.has(id)).map(([id, title]) => <label key={id}>
                <input type="checkbox" checked={answers.observations.includes(id)}
                  onChange={() => setAnswers({ ...answers, observations: toggle(answers.observations, id) })} />{title}
              </label>)}
            </fieldset>
          </details>
          <ComponentExplorer device={device} tests={answers.tests} onTest={setTest} />
        </>}
        {step === 4 && (
          <fieldset className="estimate-grid">
            <legend className="step-intro">Enter your own quotes and useful-life estimate.</legend>
            <label className="field">Currency
              <select value={estimates.currency} onChange={(event) => setEstimates({ ...estimates, currency: event.target.value })}>
                {["INR", "USD", "EUR", "GBP"].map((currency) => <option key={currency}>{currency}</option>)}
              </select>
            </label>
            <label className="field">Estimated repair cost<input required inputMode="decimal" value={estimates.repair}
              onChange={(event) => setEstimates({ ...estimates, repair: event.target.value })} /></label>
            <label className="field">Estimated replacement cost<input required inputMode="decimal" value={estimates.replacement}
              onChange={(event) => setEstimates({ ...estimates, replacement: event.target.value })} /></label>
            <label className="field">Estimated additional useful months<input required inputMode="numeric" value={estimates.months}
              onChange={(event) => setEstimates({ ...estimates, months: event.target.value })} /></label>
          </fieldset>
        )}
        {step === 5 && (
          <fieldset className="choices" disabled={busy}>
            <legend className="step-intro">Choose the decision you want this assessment to support.</legend>
            {([["repair", "Compare repair and replacement"], ["recover", "Evaluate parts for recovery"], ["recycle", "Retire and recycle this device"]] as const).map(([id, title]) => (
              <label key={id}><input type="radio" name="goal" checked={answers.goal === id}
                onChange={() => setAnswers({ ...answers, goal: id })} />{title}</label>
            ))}
          </fieldset>
        )}
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="step-actions">
          {step > 0 && <button className="button secondary" type="button" disabled={busy} onClick={() => go(step - 1)}><ArrowLeft size={16} aria-hidden="true" /> Back</button>}
          {safety?.status === "BLOCKED" && step === 2
            ? <button className="button primary" type="button" disabled={busy} onClick={() => void finish()}>{busy ? "Saving…" : "Save safety result"}</button>
            : <button className="button primary" type="button" disabled={busy} onClick={() => void advance()}>
              {busy ? "Working…" : step === 5 ? "Save and view results" : "Continue"}<ArrowRight size={16} aria-hidden="true" />
            </button>}
        </div>
        </motion.div>
      </section>
    </div>
  );
}

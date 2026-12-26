"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { ArrowRight, Boxes, FlaskConical, Plus, Search } from "lucide-react";
import {
  budgetMinor, categories, readRecovery, writeRecovery, type Asset, type Graph,
  type Match, type PlanSummary, type RecoveryPlan, type Scenario,
} from "@/lib/recovery";
import { currencyLabel, errorMessage, type Donor } from "@/lib/secondlife";
import { useCopilotCommands } from "./copilot-context";
import { RecoveryEditor } from "./recovery-editor";
import { MatchEvidence, PassportDetails, RecoveryGraph } from "./recovery-graph";
import { PlanComparison, RecoveryReport } from "./recovery-report";

type View = "inventory" | "explorer" | "optimizer" | "report";
const views = {
  inventory: { title: "Inventory", label: "Register assets, review part passports and import SecondLife handovers." },
  explorer: { title: "Compatibility explorer", label: "Trace the evidence behind potential part transfers." },
  optimizer: { title: "Optimizer", label: "Compare allocations against the same inventory, evidence and budget." },
  report: { title: "Report", label: "Review a saved plan and record transfers after completion." },
} satisfies Record<View, { title: string; label: string }>;

function getScenario(): Scenario {
  return sessionStorage.getItem("partloop-recovery") === "demo" ? "demo" : "live";
}
function subscribeScenario(callback: () => void) {
  window.addEventListener("partloop-recovery", callback);
  return () => window.removeEventListener("partloop-recovery", callback);
}
function chooseScenario(value: Scenario) {
  sessionStorage.setItem("partloop-recovery", value);
  window.dispatchEvent(new Event("partloop-recovery"));
}

export function RecoveryDesk({ view }: { view: View }) {
  const storedScenario = useSyncExternalStore(subscribeScenario, getScenario, () => "live" as Scenario);
  const router = useRouter();
  const params = useSearchParams();
  const requestedScenario = params.get("scenario");
  const scenario: Scenario = requestedScenario === "demo" || requestedScenario === "live" ? requestedScenario : storedScenario;
  const reportId = params.get("id") ?? params.get("plan");
  const [data, setData] = useState<{ scenario: Scenario; graph: Graph; donors: Donor[]; plans: PlanSummary[] } | null>(null);
  const [plan, setPlan] = useState<RecoveryPlan | null>(null);
  const [selectedAsset, setSelectedAsset] = useState(() => view === "explorer" ? params.get("asset") ?? "" : "");
  const [selectedPart, setSelectedPart] = useState("");
  const [match, setMatch] = useState<Match>();
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [editing, setEditing] = useState<Asset | "new" | null>(null);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [budget, setBudget] = useState("400");
  const [pendingBudget, setPendingBudget] = useState("");
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (requestedScenario === "demo" || requestedScenario === "live") chooseScenario(requestedScenario);
  }, [requestedScenario]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const graphRequest = view === "explorer"
      ? readRecovery<Graph>("graph?scenario=" + scenario + (reportId ? "&plan_id=" + encodeURIComponent(reportId) : ""), signal)
      : readRecovery<Asset[]>(`inventory?scenario=${scenario}`, signal).then((assets) => ({ assets, edges: [] }));
    Promise.all([
      graphRequest,
      view === "inventory" && scenario === "live" ? readRecovery<Donor[]>("donors", signal) : Promise.resolve([]),
      view === "report" ? readRecovery<PlanSummary[]>(`plans?scenario=${scenario}`, signal) : Promise.resolve([]),
      reportId ? readRecovery<RecoveryPlan>(`reports/${reportId}`, signal) : Promise.resolve(null),
    ]).then(([graph, donors, plans, report]) => {
      if (signal.aborted) return;
      setData({ scenario, graph, donors, plans });
      if (report) setPlan(report);
    }).catch((error) => { if (!signal.aborted) setError(errorMessage(error)); });
    return () => controller.abort();
  }, [scenario, view, reportId, reload]);

  const current = data?.scenario === scenario ? data : null;
  const graph = current?.graph;
  const assets = graph?.assets ?? [];
  const filteredAssets = assets.filter((asset) => (!role || asset.role === role)
    && `${asset.tag} ThinkPad T480 ${asset.variant} ${asset.configuration} ${asset.parts.map(({ fru }) => fru).join(" ")}`
      .toLowerCase().includes(search.trim().toLowerCase()));
  const focused = assets.find((asset) => asset.id === selectedAsset);
  const part = assets.flatMap((asset) => asset.parts).find(({ id }) => id === selectedPart);
  const visiblePlan = (reportId ? plan?.id === reportId : view === "optimizer" && plan?.scenario === scenario) ? plan : null;

  function updateMessage(message: string) {
    setFeedback(message);
    setReload((value) => value + 1);
  }

  async function action(work: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      await work();
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  function selectAsset(asset?: Asset) {
    setSelectedAsset(asset?.id ?? "");
    setSelectedPart("");
    setMatch(undefined);
  }

  async function runPlan() {
    const amount = budgetMinor(budget);
    if (!Number.isFinite(amount)) {
      setError("Enter a budget from 0 to 1,000,000 INR with up to two decimal places.");
      return;
    }
    await action(async () => {
      const result = await writeRecovery<RecoveryPlan>("plans", { scenario, budget_minor: amount, currency: "INR" });
      setPlan(result);
      setFeedback("Recovery plan saved.");
    });
  }

  useCopilotCommands((command) => {
    if (command.startsWith("inspect device ")) {
      const asset = assets.find(({ tag }) => tag.toLowerCase() === command.slice(15));
      if (!asset) return { feedback: "Use an asset ID from this inventory." };
      selectAsset(asset);
      return { feedback: `Selected ${asset.tag}, a ${asset.role.toLowerCase()} with ${asset.parts.length} recorded positions.` };
    }
    if (command.startsWith("select component ")) {
      const name = command.slice(17);
      const component = (focused?.parts ?? assets.flatMap((asset) => asset.parts)).find(
        (item) => item.id === name || item.category === name || categories[item.category].toLowerCase() === name);
      if (!component) return { feedback: "Choose a component category recorded in this workspace." };
      setSelectedPart(component.id);
      setMatch(undefined);
      if (view === "explorer") setInspectorOpen(true);
      return { feedback: `Selected ${categories[component.category]}.` };
    }
    if (command === "read compatibility") {
      const evidence = match?.reason ?? "Select a relationship in the compatibility graph first.";
      return { feedback: evidence, read: evidence };
    }
    if (command.startsWith("set budget ") && view === "optimizer") {
      const amount = command.slice(11);
      if (!Number.isFinite(budgetMinor(amount))) return { feedback: "Say a valid INR amount, for example Set budget 400." };
      setPendingBudget(amount);
      return { feedback: `Budget request received. Confirm ${amount} INR in the optimizer controls.` };
    }
    if (command === "explain recovery plan" || command === "explain baseline") {
      if (!visiblePlan) return { feedback: "Open or generate a saved recovery plan first." };
      const result = `The optimized plan proposes ${visiblePlan.optimized.restored} restorations, compared with ${visiblePlan.baseline.restored} from greedy allocation. The optimized estimate is ${currencyLabel(visiblePlan.optimized.cost_minor, visiblePlan.currency)}.`;
      return { feedback: result, read: result };
    }
  });

  return <div className="recovery-desk">
    <header className="lab-topline">
      <div><p className="eyebrow"><span /> Recovery Lab</p><h1>{views[view].title}</h1><p>{views[view].label}</p></div>
      <div className="lab-scenario">
        <label className="field">Workspace data<select value={scenario} onChange={(event) => {
          chooseScenario(event.target.value as Scenario);
          setSelectedAsset(""); setSelectedPart(""); setMatch(undefined); setEditing(null); setInspectorOpen(false);
          setError(""); setFeedback(""); setPendingBudget("");
          if (reportId || requestedScenario) router.replace(`/recovery/${view}`);
        }}><option value="live">Local inventory</option><option value="demo">Demo inventory</option></select></label>
        {scenario === "demo" && <button className="button secondary" type="button" disabled={busy} onClick={() => {
          if (assets.length && !window.confirm("Replace the demo inventory? Saved demo reports remain available.")) return;
          void action(async () => {
            await writeRecovery("demo/reset", { confirmed: true });
            setPlan(null); setSelectedAsset(""); setSelectedPart(""); setMatch(undefined); setEditing(null); setInspectorOpen(false);
            updateMessage("Loaded 12 synthetic T480 assets.");
          });
        }}><FlaskConical size={16} /> {assets.length ? "Reset demo" : "Load demo"}</button>}
      </div>
    </header>

    {(visiblePlan?.scenario ?? scenario) === "demo" && <p className="lab-banner"><FlaskConical size={15} /> Demonstration data · asset IDs, conditions, test reports and estimates are synthetic.</p>}
    {feedback && <p role="status" className="lab-notice">{feedback}</p>}
    {error && <p className="form-error" role="alert">{error}</p>}
    {!current && !error && <p className="lab-notice" role="status">Loading Recovery Lab…</p>}
    {!current && error && <button type="button" className="button secondary" onClick={() => { setError(""); setReload(reload + 1); }}>Try again</button>}

    {current && view === "inventory" && <>
      <div className="lab-filter-row">
        <label className="field"><span><Search size={15} /> Search inventory</span><input type="search" value={search} placeholder="Asset ID, machine type, or FRU" onChange={(event) => setSearch(event.target.value)} /></label>
        <label className="field">Filter by role<select value={role} onChange={(event) => setRole(event.target.value)}>
          <option value="">All roles</option><option value="DONOR">Donor</option><option value="RECIPIENT">Recipient</option><option value="HOLD">Hold</option>
        </select></label>
        <button className="button primary" onClick={() => setEditing("new")} type="button"><Plus size={16} /> Register device</button>
      </div>
      {editing && <RecoveryEditor key={editing === "new" ? "new" : editing.id} asset={editing === "new" ? undefined : editing} busy={busy} onClose={() => setEditing(null)}
        onSave={(draft) => void action(async () => {
          const saved = editing === "new"
            ? await writeRecovery<Asset>(`inventory?scenario=${scenario}`, draft)
            : await writeRecovery<Asset>(`inventory/${editing.id}`, draft, "PUT");
          selectAsset(saved);
          setEditing(null);
          updateMessage(`${saved.tag} saved.`);
        })} />}
      <div className="lab-inventory-layout">
        <section className="lab-surface lab-inventory-table">
          <div className="lab-section-head"><h2>Device inventory</h2><span className="lab-note">{filteredAssets.length} of {assets.length} assets</span></div>
          {filteredAssets.length ? <ul className="inventory-list">
            {filteredAssets.map((asset) => {
              const issues = asset.parts.filter(({ condition, required }) => required && (condition === "FAILED" || condition === "MISSING"));
              const tested = asset.parts.filter(({ condition, test_status }) => condition === "WORKING" && test_status === "INDEPENDENT");
              return <li key={asset.id}><button type="button" onClick={() => selectAsset(asset)} aria-label={asset.tag}
                aria-pressed={asset.id === selectedAsset} className="inventory-row">
                <Image src="/hardware/thinkpad-t480.png" width={70} height={47} alt="" />
                <span className="inventory-identity">
                  <strong>{asset.tag}</strong>
                  <small>Lenovo ThinkPad T480 · {asset.variant === "unknown" ? "Type unconfirmed" : asset.variant}</small>
                </span>
                <span className="inventory-state">
                  <span className={`lab-tag lab-${asset.safety.toLowerCase()}`}>{asset.role.toLowerCase()}</span>
                  <small>{asset.safety === "UNSAFE" ? "Safety hold" : asset.working ? "Working" : asset.safety === "UNKNOWN" ? "Safety unconfirmed" : "Needs review"}</small>
                  <small>{tested.length} tested working · {issues.length} required missing or failed</small>
                </span>
              </button></li>;
            })}
          </ul> : <p className="lab-empty">{assets.length ? "No devices match these filters." : "Register a device or import a SecondLife donor to get started."}</p>}
          {!!filteredAssets.length && <p className="lab-note inventory-image-note">Device images are illustrative model views.</p>}
        </section>
        <aside className="lab-surface lab-inspector" aria-label="Asset and passport details">
          <h2>{focused?.tag ?? "Asset inspector"}</h2>
          {focused ? <>
            <p>{focused.configuration || "ThinkPad T480"} · {focused.variant}</p>
            <div className="lab-filter-row">
              <button className="button secondary" type="button" onClick={() => setEditing(focused)}>Edit asset</button>
              <button className="button secondary" type="button" disabled={busy} onClick={() => {
                if (!window.confirm(`Archive ${focused.tag}? Its transfer history will remain available.`)) return;
                void action(async () => {
                  await writeRecovery(`inventory/${focused.id}`, { confirmed: true }, "DELETE");
                  setSelectedAsset(""); setSelectedPart(""); setEditing(null);
                  updateMessage(`${focused.tag} archived.`);
                });
              }}>Archive asset</button>
            </div>
            <div className="component-picker">{focused.parts.map((item) => <button key={item.id} type="button" aria-pressed={item.id === selectedPart}
              onClick={() => setSelectedPart(item.id)}>{categories[item.category]}</button>)}</div>
            <Link href={`/recovery/explorer?${new URLSearchParams({ scenario, asset: focused.id })}`} className="button secondary">
              Explore compatibility <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </> : <p className="lab-note">Select an asset to review its component positions and passports.</p>}
          {part && <PassportDetails part={part} sourceTag={assets.find(({ id }) => id === part.source_id)?.tag} />}
        </aside>
      </div>
      {scenario === "live" && <section className="lab-surface lab-import"><h2>SecondLife handovers</h2>
        {current.donors.length ? <ul>{current.donors.map((donor) => <li key={donor.assessment_id}>
          <details className="lab-donor-preview">
            <summary>{donor.device.model} · {donor.variant ?? "Unknown machine type"} · {donor.components.length} component records</summary>
            <ul className="findings-list">{donor.components.map((item) => <li key={item.id}>
              <strong>{item.name}</strong><span>{item.condition.toLowerCase()}</span>
              {item.user_reported_evidence && <p>User-reported test: {item.user_reported_evidence}</p>}
            </li>)}</ul>
          </details>
          <Link href={`/secondlife/results?id=${donor.assessment_id}`}>View assessment</Link>
          <button className="button secondary" type="button" disabled={busy || assets.some((asset) => asset.origin === donor.assessment_id)}
            onClick={() => void action(async () => {
              const imported = await writeRecovery<Asset>(`import/${donor.assessment_id}`, {});
              selectAsset(imported);
              updateMessage("Donor imported. Review safety, FRU identity and independent test records before planning.");
            })}>{assets.some((asset) => asset.origin === donor.assessment_id) ? "Imported" : "Import donor"}</button>
        </li>)}</ul> : <p className="lab-note">Confirmed donor handovers will appear here.</p>}
      </section>}
    </>}

    {current && view === "explorer" && graph && <div className="lab-workbench" data-inspector-open={inspectorOpen}>
      <RecoveryGraph graph={graph} proposed={visiblePlan?.optimized.transfers}
        assetFilter={focused?.id ?? ""} onAsset={(id) => selectAsset(assets.find((asset) => asset.id === id))} selectedPart={selectedPart}
        evidenceTarget={inspectorOpen ? "#recovery-evidence-heading" : undefined}
        onPart={(id) => { setSelectedPart(id); setMatch(undefined); setInspectorOpen(true); }} selected={match}
        onClear={() => { setSelectedPart(""); setMatch(undefined); }}
        onSelect={(edge) => { setMatch(edge); setSelectedPart(edge.source_id); setInspectorOpen(true); }}
        actions={<button className="button secondary" type="button" aria-controls="recovery-evidence" aria-expanded={inspectorOpen}
          onClick={() => setInspectorOpen(!inspectorOpen)}>{inspectorOpen ? "Hide inspector" : "Show inspector"}</button>} />
      <aside id="recovery-evidence" className="lab-surface lab-inspector" aria-labelledby="recovery-evidence-heading" hidden={!inspectorOpen}>
        <h2 id="recovery-evidence-heading" tabIndex={-1}>Evidence inspector</h2>
        {match && <>
          <h3>{categories[match.category]} transfer</h3>
          <MatchEvidence
            key={`${match.source_id}:${match.slot_id}`}
            match={match}
            donorTag={assets.find(({ id }) => id === match.donor_id)?.tag}
            recipientTag={assets.find(({ id }) => id === match.recipient_id)?.tag}
          />
        </>}
        {part && <PassportDetails part={part} sourceTag={assets.find(({ id }) => id === part.source_id)?.tag} />}
        {!match && !part && <p className="lab-note">Select a component or relationship to read its evidence.</p>}
      </aside>
    </div>}

    {current && view === "optimizer" && <div className="lab-optimizer-layout">
      <div className="lab-optimizer-main">
        {visiblePlan ? <PlanComparison key={visiblePlan.id} plan={visiblePlan} /> : <section className="lab-surface">
          <Boxes size={28} aria-hidden="true" /><h2>Recovery plan</h2>
          <p className="lab-empty">{assets.length ? "Generate a plan to compare verified transfers with greedy allocation." : "The workspace has no registered devices. Add inventory or load the demo to exercise the solver."}</p>
        </section>}
      </div>
      <aside className="lab-surface lab-constraints"><h2>Planning controls</h2>
        <label className="field">Recovery budget (INR)<input type="text" inputMode="decimal" value={budget} onChange={(event) => setBudget(event.target.value)} /></label>
        {visiblePlan && budgetMinor(budget) !== visiblePlan.budget_minor &&
          <p className="lab-note" role="status">The displayed plan uses the earlier budget. Generate a new plan to apply this change.</p>}
        {pendingBudget && <p className="lab-banner">Requested budget {pendingBudget} INR <button className="button secondary" type="button" onClick={() => { setBudget(pendingBudget); setPendingBudget(""); }}>Confirm budget</button></p>}
        <h3>Objective priority</h3>
        <ol><li>Restore the most recipients.</li><li>Minimize expenditure.</li><li>Minimize component transfers.</li><li>Preserve functioning donors where possible.</li></ol>
        <p className="lab-note">The solver uses verified part matches, independently tested working supplies and cleared devices.</p>
        <button className="button primary" type="button" onClick={() => void runPlan()} disabled={busy}>{busy ? "Running solver…" : "Generate recovery plan"}</button>
        {visiblePlan && <div className="lab-plan-links">
          <Link href={`/recovery/report?id=${visiblePlan.id}`}>Open saved report <ArrowRight size={16} /></Link>
          <Link href={`/recovery/explorer?plan=${visiblePlan.id}`}>View proposed transfers <ArrowRight size={16} /></Link>
        </div>}
      </aside>
    </div>}

    {current && view === "report" && <>
      <label className="field lab-report-select">Saved reports<select value={reportId ?? ""} onChange={(event) => {
        setError("");
        router.push(event.target.value ? `/recovery/report?id=${event.target.value}` : "/recovery/report");
      }}>
        <option value="">Choose a saved report</option>
        {reportId && !current.plans.some(({ id }) => id === reportId) && <option value={reportId}>Linked report</option>}
        {current.plans.map((row) => <option value={row.id} key={row.id}>{new Date(row.created_at).toLocaleString()} · {row.restored} proposed · {row.completed_at ? "confirmed" : "open"}</option>)}
      </select></label>
      {visiblePlan ? <RecoveryReport key={visiblePlan.id} plan={visiblePlan} busy={busy}
        onConfirm={() => void action(async () => {
          const confirmed = await writeRecovery<RecoveryPlan>(`plans/${visiblePlan.id}/confirm`, { confirmed: true });
          setPlan(confirmed);
          updateMessage("Completed transfers recorded.");
        })} /> : <p className="lab-notice">Generate a recovery plan in the optimizer or choose a saved report.</p>}
    </>}
  </div>;
}

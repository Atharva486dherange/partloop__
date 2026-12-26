"use client";

import { useState } from "react";
import { Plus, Save, X } from "lucide-react";
import { blankAsset, blankPart, categories, draftFor, type Asset, type AssetDraft, type Category, type PartDraft } from "@/lib/recovery";

export function RecoveryEditor({ asset, onSave, onClose, busy }: {
  asset?: Asset; onSave: (draft: AssetDraft) => void; onClose: () => void; busy: boolean;
}) {
  const [draft, setDraft] = useState<AssetDraft>(() => asset ? draftFor(asset) : blankAsset);
  const [error, setError] = useState("");
  const remaining = (Object.keys(categories) as Category[]).filter((category) => !draft.parts.some((part) => part.category === category));
  const add = remaining[0];

  function setPart(index: number, patch: Partial<PartDraft>) {
    setDraft({ ...draft, parts: draft.parts.map((part, current) => index === current ? { ...part, ...patch } : part) });
  }

  return <form className="lab-surface lab-editor" onSubmit={(event) => {
    event.preventDefault();
    if (draft.parts.some((part) => part.test_status !== "UNTESTED" && (part.test_evidence.trim().length < 8 || !["WORKING", "DEGRADED", "FAILED"].includes(part.condition)))) {
      setError("Recorded tests need a result and an evidence reference of at least eight characters.");
      return;
    }
    setError("");
    onSave(draft);
  }}>
    <div className="lab-section-head"><h2>{asset ? `Edit ${asset.tag}` : "Register a laptop"}</h2>
      <button className="button secondary" type="button" onClick={onClose}><X size={16} /> Close</button>
    </div>
    <div className="lab-fields">
      <label className="field">Asset ID<input value={draft.tag} pattern="[A-Za-z0-9][A-Za-z0-9_.\-]*" maxLength={48} required
        onChange={(event) => setDraft({ ...draft, tag: event.target.value })} /></label>
      <label className="field">T480 machine type<select value={draft.variant}
        onChange={(event) => setDraft({ ...draft, variant: event.target.value as AssetDraft["variant"] })}>
        <option value="unknown">Unknown</option><option>20L5</option><option>20L6</option>
      </select></label>
      <label className="field">Role<select value={draft.role} onChange={(event) => setDraft({ ...draft, role: event.target.value as AssetDraft["role"] })}>
        <option value="RECIPIENT">Recipient</option><option value="DONOR">Donor</option><option value="HOLD">Hold</option>
      </select></label>
      <label className="field">Safety clearance<select value={draft.safety} onChange={(event) => setDraft({ ...draft, safety: event.target.value as AssetDraft["safety"] })}>
        <option value="UNKNOWN">Pending inspection</option><option value="CLEAR">Cleared by operator</option><option value="UNSAFE">Unsafe</option>
      </select></label>
    </div>
    <label className="field">Configuration notes<textarea rows={2} maxLength={350} value={draft.configuration}
      onChange={(event) => setDraft({ ...draft, configuration: event.target.value })} /></label>
    <label className="lab-checkbox"><input type="checkbox" checked={draft.working} onChange={(event) => setDraft({ ...draft, working: event.target.checked })} /> Device is currently functioning</label>
    <fieldset className="lab-part-forms"><legend>Component positions</legend>
      <p>Record every position required for this repair. Include failed or missing positions and their exact replacement FRUs.</p>
      {draft.parts.map((part, index) => <details className="lab-part-form" key={part.category} open={!part.id || undefined}>
        <summary>{categories[part.category]} · {part.condition.toLowerCase()}</summary>
        <div className="lab-fields">
          <label className="field">Category<select value={part.category} disabled={!!part.id}
            onChange={(event) => setPart(index, { category: event.target.value as Category, profile: "unspecified" })}>
            {[part.category, ...remaining].map((category) => <option key={category} value={category}>{categories[category]}</option>)}
          </select></label>
          <label className="field">Manufacturer FRU<input value={part.fru} maxLength={32} onChange={(event) => setPart(index, { fru: event.target.value })} /></label>
          <label className="field">Configuration profile<select value={part.profile}
            onChange={(event) => setPart(index, { profile: event.target.value as PartDraft["profile"] })}>
            <option value="unspecified">Unspecified</option>
            {part.category === "keyboard" && <option value="de-backlit">German QWERTZ, backlit</option>}
            {part.category === "battery" && <><option value="internal">Internal battery</option><option value="external">External battery</option></>}
          </select></label>
          <label className="field">Condition<select value={part.condition} onChange={(event) => setPart(index, { condition: event.target.value as PartDraft["condition"] })}>
            {["UNKNOWN", "UNTESTED", "WORKING", "DEGRADED", "FAILED", "MISSING"].map((value) => <option key={value}>{value}</option>)}
          </select></label>
          <label className="field">Identity evidence<input placeholder="Part label or original configuration reference" maxLength={350} value={part.identity_evidence}
            onChange={(event) => setPart(index, { identity_evidence: event.target.value })} /></label>
          <label className="field">Test verification<select value={part.test_status} onChange={(event) => setPart(index, { test_status: event.target.value as PartDraft["test_status"] })}>
            <option value="UNTESTED">Untested</option><option value="SELF_REPORTED">User-reported</option><option value="INDEPENDENT">Independent test record</option>
          </select></label>
          <label className="field">Test evidence<input placeholder="Tester and result reference" maxLength={350} value={part.test_evidence}
            onChange={(event) => setPart(index, { test_evidence: event.target.value })} /></label>
          <label className="field">Transfer estimate (INR)<input type="number" min={0} step=".01" max={1000000} value={part.cost_minor / 100}
            onChange={(event) => setPart(index, { cost_minor: Math.round((event.target.valueAsNumber || 0) * 100) })} /></label>
        </div>
        <label className="lab-checkbox"><input type="checkbox" checked={part.required} onChange={(event) => setPart(index, { required: event.target.checked })} /> Required for device operation within this assessment</label>
        <button className="button secondary" type="button" onClick={() => setDraft({ ...draft, parts: draft.parts.filter((_, current) => index !== current) })}>Remove position</button>
      </details>)}
      {add && <button className="button secondary" type="button" onClick={() => setDraft({ ...draft, parts: [...draft.parts, blankPart(add)] })}><Plus size={16} /> Add component position</button>}
    </fieldset>
    {error && <p role="alert" className="form-error">{error}</p>}
    <button className="button primary" disabled={busy} type="submit"><Save size={16} /> Save inventory device</button>
  </form>;
}

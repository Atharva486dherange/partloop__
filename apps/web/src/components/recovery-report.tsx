"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Battery, CircuitBoard, Download, Keyboard, Pause, Play, Printer } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { categories, sourceTitle, type RecoveryPlan } from "@/lib/recovery";
import { currencyLabel } from "@/lib/secondlife";

export function PlanComparison({ plan, full = false }: { plan: RecoveryPlan; full?: boolean }) {
  const reduced = useReducedMotion();
  const [strategy, setStrategy] = useState<"baseline" | "optimized">("optimized");
  const [replayStep, setReplayStep] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const tags = new Map(plan.inventory.map((asset) => [asset.id, asset.tag]));
  const money = (value: number) => currencyLabel(value, plan.currency);
  const { baseline, optimized, solver } = plan;
  const selected = plan[strategy];
  const transferCount = selected.transfers.length;
  const activeTransfer = selected.transfers[replayStep];

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      if (replayStep >= transferCount - 1) setPlaying(false);
      else setReplayStep(replayStep + 1);
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [playing, replayStep, transferCount]);

  const maximum = Math.max(baseline.restored, optimized.restored, 1);
  const outcomes = [
    ["baseline", "Greedy allocation", baseline],
    ["optimized", "PartLoop optimization", optimized],
  ] as const;
  const metrics = [
    ["Proposed restorations", baseline.restored, optimized.restored],
    ["Estimated expenditure", money(baseline.cost_minor), money(optimized.cost_minor)],
    ["Components reused", baseline.reused, optimized.reused],
    ["Tested working donor stock left", baseline.remaining_reusable, optimized.remaining_reusable],
    ["Unresolved recipients", baseline.unresolved, optimized.unresolved],
  ] as const;
  const status = plan.completed_at && strategy === "optimized" ? "Recorded" : "Projected";

  return (
    <>
      <section className="optimizer-scoreboard" aria-labelledby="comparison-heading">
        <div className="lab-section-head">
          <h2 id="comparison-heading">Proposed restorations</h2>
          <span className="lab-tag lab-verified">
            {solver.status === "OPTIMAL" ? "Optimal" : "Feasible"}
          </span>
        </div>
        <p className="lab-note">
          {plan.inventory.length} {plan.scenario === "demo" ? "synthetic devices" : "devices"} ·{" "}
          {money(plan.budget_minor)} budget · {optimized.eligible} eligible recipients
        </p>

        <div className="strategy-cards">
          {outcomes.map(([id, label, outcome]) => (
            <button
              className={`strategy-card strategy-${id}`}
              key={id}
              type="button"
              aria-pressed={id === strategy}
              onClick={() => {
                setStrategy(id);
                setReplayStep(-1);
                setPlaying(false);
              }}
            >
              <span>{label}</span>
              <strong>
                {outcome.restored} {outcome.restored === 1 ? "device" : "devices"}
              </strong>
              <i className="strategy-scale" aria-hidden="true">
                <motion.i
                  initial={reduced ? false : { width: 0 }}
                  animate={{ width: `${(outcome.restored / maximum) * 100}%` }}
                  transition={{ duration: 0.35, ease: "easeOut" }}
                />
              </i>
              <small>{money(outcome.cost_minor)} estimated expenditure</small>
            </button>
          ))}
        </div>

        {solver.status === "FEASIBLE" && (
          <p className="lab-note">
            The solve reached its time limit. The first objective upper bound is {solver.upper_bound} devices.
          </p>
        )}

        <details className="result-disclosure">
          <summary>Comparison details and eligibility</summary>
          <table>
            <thead>
              <tr>
                <th scope="col">Measure</th>
                <th scope="col">Greedy</th>
                <th scope="col">Optimized</th>
              </tr>
            </thead>
            <tbody>
              {metrics.map(([name, before, after]) => (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  <td>{before}</td>
                  <td>
                    <strong>{after}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="lab-note">
            {solver.stages_optimal}/5 objectives proven.
            {plan.compatibility_summary &&
              ` Excluded relationships: ${plan.compatibility_summary.unknown} unknown, ${plan.compatibility_summary.incompatible} incompatible, ${plan.compatibility_summary.verified - plan.compatibility_summary.eligible} verified but ineligible.`}
          </p>
        </details>
      </section>

      <section className="lab-surface lab-transfers">
        <div className="lab-section-head">
          <div>
            <h2>{plan.completed_at && strategy === "optimized" ? "Recorded transfers" : "Proposed transfers"}</h2>
            <p>{strategy === "optimized" ? "PartLoop optimization" : "Greedy allocation"}</p>
          </div>
          {transferCount > 0 && (
            <button
              type="button"
              className="button sm secondary lab-no-print"
              onClick={() => {
                setReplayStep(0);
                setPlaying(true);
              }}
            >
              <Play size={15} aria-hidden="true" /> Replay transfers
            </button>
          )}
        </div>

        {activeTransfer && (
          <div className="replay-controls lab-no-print">
            <button type="button" className="button sm secondary" onClick={() => setPlaying(!playing)}>
              {playing ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
              {playing ? "Pause replay" : "Resume replay"}
            </button>
            <button
              type="button"
              className="button sm secondary"
              disabled={replayStep === 0}
              onClick={() => {
                setPlaying(false);
                setReplayStep(replayStep - 1);
              }}
            >
              Previous transfer
            </button>
            <button
              type="button"
              className="button sm secondary"
              disabled={replayStep === transferCount - 1}
              onClick={() => {
                setPlaying(false);
                setReplayStep(replayStep + 1);
              }}
            >
              Next transfer
            </button>
            <p role="status">
              Transfer {replayStep + 1} of {transferCount} · {tags.get(activeTransfer.donor_id)} to{" "}
              {tags.get(activeTransfer.recipient_id)}
            </p>
          </div>
        )}

        {transferCount > 0 ? (
          <ol className={activeTransfer ? "transfer-replay" : undefined}>
            {selected.transfers.map((transfer, index) => {
              const Icon =
                transfer.category === "keyboard"
                  ? Keyboard
                  : transfer.category === "battery"
                    ? Battery
                    : CircuitBoard;
              return (
                <motion.li
                  key={transfer.source_id}
                  aria-current={index === replayStep ? "step" : undefined}
                  animate={
                    reduced
                      ? undefined
                      : index === replayStep
                        ? { scale: 1.008 }
                        : { scale: 1 }
                  }
                  transition={{ duration: 0.2 }}
                >
                  <div className="transfer-route">
                    <div>
                      <small>Donor</small>
                      <strong>{tags.get(transfer.donor_id) ?? transfer.donor_id}</strong>
                    </div>
                    <div className="transfer-part">
                      <Icon size={20} aria-hidden="true" />
                      <span>
                        <strong>{categories[transfer.category]}</strong>
                        <small>{money(transfer.cost_minor)}</small>
                      </span>
                    </div>
                    <ArrowRight size={20} aria-label="to" />
                    <div>
                      <small>Recipient</small>
                      <strong>{tags.get(transfer.recipient_id) ?? transfer.recipient_id}</strong>
                    </div>
                  </div>
                  <details className="result-disclosure" open={full || undefined}>
                    <summary>Compatibility evidence</summary>
                    <p>{transfer.reason}</p>
                    <ul className="source-list">
                      {transfer.sources.map((source) => (
                        <li key={source}>
                          <a href={source} target="_blank" rel="noreferrer">
                            {sourceTitle(source)}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </details>
                </motion.li>
              );
            })}
          </ol>
        ) : (
          <p>No fully eligible restoration fits this budget and inventory.</p>
        )}
      </section>

      <details className="lab-surface result-disclosure" open={full || undefined}>
        <summary>Before and after by device</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Asset</th>
              <th scope="col">Before</th>
              <th scope="col">{status} after</th>
            </tr>
          </thead>
          <tbody>
            {selected.assets.map((asset) => (
              <tr key={asset.id}>
                <th scope="row">{asset.tag}</th>
                <td>{asset.before}</td>
                <td>
                  {status === "Recorded" && asset.after === "Proposed restored"
                    ? "Restoration recorded"
                    : asset.after}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}

export function RecoveryReport({
  plan,
  busy,
  onConfirm,
}: {
  plan: RecoveryPlan;
  busy: boolean;
  onConfirm: () => void;
}) {
  const reduced = useReducedMotion();
  const [confirmed, setConfirmed] = useState(false);
  const costs = new Map<string, number>();
  for (const transfer of plan.optimized.transfers) {
    const category = categories[transfer.category];
    costs.set(category, (costs.get(category) ?? 0) + transfer.cost_minor);
  }
  const unusedBudget = plan.budget_minor - plan.optimized.cost_minor;

  function download() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(plan, null, 2)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `partloop-recovery-${plan.id}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <article className="lab-report">
      <div className="lab-report-head">
        <div>
          <p className="eyebrow">
            <span /> {plan.scenario === "demo" ? "Synthetic demonstration" : "Recovery Lab"}
          </p>
          <h2>{plan.completed_at ? "Recorded recovery" : "Proposed recovery"}</h2>
          <p>Saved {new Date(plan.created_at).toLocaleString()}</p>
          {plan.completed_at && (
            <p>
              {plan.scenario === "demo" ? "Simulation recorded" : "Transfers confirmed"}{" "}
              {new Date(plan.completed_at).toLocaleString()}
            </p>
          )}
        </div>
        <div className="lab-filter-row lab-no-print">
          <button className="button sm secondary" type="button" onClick={download}>
            <Download size={15} aria-hidden="true" /> Export JSON
          </button>
          <button className="button sm secondary" type="button" onClick={() => window.print()}>
            <Printer size={15} aria-hidden="true" /> Print report
          </button>
        </div>
      </div>

      <PlanComparison key={plan.id} plan={plan} full />

      <section className="lab-surface" aria-labelledby="report-cost-heading">
        <h2 id="report-cost-heading">Optimized expenditure</h2>
        <dl className="report-costs">
          {[...costs].map(([category, cost]) => (
            <div key={category}>
              <dt>{category}</dt>
              <dd>{currencyLabel(cost, plan.currency)}</dd>
              <dd className="report-cost-track" aria-hidden="true">
                <motion.span
                  initial={reduced ? false : { width: 0 }}
                  animate={{
                    width: `${plan.budget_minor > 0 ? (cost / plan.budget_minor) * 100 : 0}%`,
                  }}
                  transition={{ duration: 0.35, ease: "easeOut" }}
                />
              </dd>
            </div>
          ))}
          <div>
            <dt>Total estimated expenditure</dt>
            <dd>{currencyLabel(plan.optimized.cost_minor, plan.currency)}</dd>
          </div>
          <div>
            <dt>Unallocated budget</dt>
            <dd>{currencyLabel(unusedBudget, plan.currency)}</dd>
          </div>
        </dl>
        {costs.size > 0 && (
          <p className="lab-note">
            Each bar shows the share of the original budget used by that component type.
          </p>
        )}
      </section>

      <details className="lab-surface result-disclosure">
        <summary>Initial inventory</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Asset</th>
              <th scope="col">Machine type</th>
              <th scope="col">Role</th>
              <th scope="col">Safety</th>
              <th scope="col">Positions</th>
            </tr>
          </thead>
          <tbody>
            {plan.inventory.map((asset) => (
              <tr key={asset.id}>
                <th scope="row">{asset.tag}</th>
                <td>{asset.variant}</td>
                <td>{asset.role.toLowerCase()}</td>
                <td>{asset.safety.toLowerCase()}</td>
                <td>{asset.parts.length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>

      <section className="lab-surface">
        <h2>Planning assumptions</h2>
        <ul className="lab-assumptions">
          <li>Each proposed restoration fills every required failed or missing position recorded for the device.</li>
          <li>Allocations use cleared devices, exact verified FRUs and independently tested working supplies.</li>
          <li>Costs are operator estimates in {plan.currency}. Environmental impact requires separate measurements.</li>
        </ul>
      </section>

      {!plan.completed_at && !!plan.optimized.transfers.length && (
        <section className="lab-surface lab-no-print">
          <h2>Record completed transfers</h2>
          <label className="lab-checkbox">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
            />
            {plan.scenario === "demo"
              ? "Simulate completing every transfer in this demo."
              : "I confirm that every listed transfer is complete and the recipient devices were checked."}
          </label>
          <button
            className="button primary"
            disabled={!confirmed || busy}
            onClick={onConfirm}
            type="button"
          >
            Confirm completed transfers
          </button>
        </section>
      )}
    </article>
  );
}

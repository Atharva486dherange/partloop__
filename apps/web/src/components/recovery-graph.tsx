"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import { Background, Controls, Position, ReactFlow, type Edge, type Node } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { ArrowRight } from "lucide-react";
import { categories, sourceTitle, type Graph, type Match, type Passport } from "@/lib/recovery";

export function MatchEvidence({
  match,
  donorTag,
  recipientTag,
}: {
  match: Match;
  donorTag?: string;
  recipientTag?: string;
}) {
  return (
    <div className="match-evidence">
      {(donorTag || recipientTag) && (
        <div className="match-connection-card" aria-label="Selected donor-to-recipient transfer candidate">
          <span>
            <Image src="/hardware/thinkpad-t480.png" width={54} height={36} alt="" />
            <strong>{donorTag ?? match.donor_id}</strong>
          </span>
          <span className={`status-pill is-${match.status.toLowerCase()}`}>
            {categories[match.category]} <ArrowRight size={13} aria-hidden="true" />
          </span>
          <span>
            <Image src="/hardware/thinkpad-t480.png" width={54} height={36} alt="" />
            <strong>{recipientTag ?? match.recipient_id}</strong>
          </span>
        </div>
      )}

      <span className={`lab-tag lab-${match.status.toLowerCase()}`}>{match.status.toLowerCase()}</span>
      <p>{match.reason}</p>
      {match.status === "VERIFIED" && !match.eligible && (
        <p>Excluded from planning by condition, safety, or restoration requirements.</p>
      )}
      <details className="lab-evidence-disclosure">
        <summary>View source evidence</summary>
        <p className="lab-note">
          Sources reviewed <time dateTime={match.reviewed_on}>{match.reviewed_on}</time>
        </p>
        <ul className="source-list">
          {match.sources.map((source) => (
            <li key={source}>
              <a href={source} target="_blank" rel="noreferrer">
                {sourceTitle(source)}
              </a>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

export function PassportDetails({ part, sourceTag }: { part: Passport; sourceTag?: string }) {
  return (
    <div className="passport-details">
      <h3>{categories[part.category]}</h3>
      <dl className="lab-facts">
        <div>
          <dt>{part.condition === "MISSING" ? "Required FRU" : "Manufacturer FRU"}</dt>
          <dd>{part.fru || "Unknown"}</dd>
        </div>
        <div>
          <dt>Condition</dt>
          <dd>{part.condition.toLowerCase()}</dd>
        </div>
        <div>
          <dt>Test verification</dt>
          <dd>
            {part.test_status === "INDEPENDENT"
              ? "Independent test recorded"
              : part.test_status === "SELF_REPORTED"
                ? "User-reported"
                : "Untested"}
          </dd>
        </div>
      </dl>
      <details className="lab-evidence-disclosure" key={part.id}>
        <summary>Technical passport and sources</summary>
        <dl className="lab-facts">
          <div>
            <dt>Interface and form</dt>
            <dd>{part.interface_form}</dd>
          </div>
          <div>
            <dt>Configuration</dt>
            <dd>
              {part.profile} · {part.constraint}
            </dd>
          </div>
          <div>
            <dt>Source asset</dt>
            <dd>{sourceTag ?? part.source_id}</dd>
          </div>
          <div>
            <dt>Identity evidence</dt>
            <dd>{part.identity_evidence || "None recorded"}</dd>
          </div>
          <div>
            <dt>Test evidence</dt>
            <dd>{part.test_evidence || "None recorded"}</dd>
          </div>
          <div>
            <dt>{part.condition === "MISSING" ? "Position ID" : "Passport ID"}</dt>
            <dd className="lab-mono">{part.id}</dd>
          </div>
        </dl>
        <ul className="source-list">
          {part.sources.map((source) => (
            <li key={source}>
              <a href={source} target="_blank" rel="noreferrer">
                {sourceTitle(source)}
              </a>
            </li>
          ))}
        </ul>
      </details>
      {part.history.length > 0 && (
        <div className="lab-history">
          <h4>Confirmed transfer history</h4>
          <ul className="source-list">
            {part.history.map((event) => (
              <li key={event.plan_id}>
                <a href={`/recovery/report?id=${event.plan_id}`}>
                  {event.confirmed_at.slice(0, 10)} · View completed report
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function RecoveryGraph({
  graph,
  proposed = [],
  assetFilter,
  onAsset,
  selectedPart,
  onPart,
  selected,
  onSelect,
  onClear,
  actions,
  evidenceTarget,
}: {
  graph: Graph;
  proposed?: Match[];
  assetFilter: string;
  onAsset: (id: string) => void;
  selectedPart: string;
  onPart: (part: string) => void;
  selected?: Match;
  onSelect: (match: Match) => void;
  onClear: () => void;
  actions: ReactNode;
  evidenceTarget?: string;
}) {
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [limit, setLimit] = useState(24);
  const tags = new Map(graph.assets.map((asset) => [asset.id, asset.tag]));
  const parts = new Map(graph.assets.flatMap((asset) => asset.parts.map((part) => [part.id, part] as const)));
  const pair = (match: Match) => `${match.source_id}:${match.slot_id}`;
  const proposedPairs = new Set(proposed.map(pair));
  const matches = graph.edges.filter(
    (edge) =>
      (!category || edge.category === category) &&
      (!status || edge.status === status) &&
      (!assetFilter || edge.donor_id === assetFilter || edge.recipient_id === assetFilter),
  );
  const visible = matches.slice(0, limit);
  const sources = [...new Set(visible.map(({ source_id }) => source_id))];
  const targets = [...new Set(visible.map(({ slot_id }) => slot_id))];
  const nodes: Node[] = [sources, targets].flatMap((ids, column) =>
    ids.map((id, index) => {
      const part = parts.get(id);
      const tag = part && tags.get(part.asset_id);
      const label = part && categories[part.category];
      return {
        id,
        type: column ? "output" : "input",
        position: { x: column ? 390 : 20, y: index * 72 + 20 },
        ariaLabel: part ? `${tag} · ${label} · ${part.condition.toLowerCase()}` : id,
        data: {
          label: part ? (
            <span className="graph-part">
              <Image src="/hardware/thinkpad-t480.png" alt="" width={38} height={32} />
              <span>
                <strong>{tag}</strong>
                <small>
                  {label} · {part.condition.toLowerCase()}
                </small>
              </span>
            </span>
          ) : (
            id
          ),
        },
        className: `lab-graph-node ${column ? "is-recipient" : "is-donor"} ${selectedPart === id ? "is-selected" : ""}`,
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
        draggable: false,
      };
    }),
  );
  const edges: Edge[] = visible.map((match) => ({
    id: pair(match),
    source: match.source_id,
    target: match.slot_id,
    animated: proposedPairs.has(pair(match)),
    className: match.status === "VERIFIED" ? "verified-edge" : "uncertain-edge",
    style: {
      stroke: proposedPairs.has(pair(match))
        ? "#111820"
        : match.status === "VERIFIED"
          ? "#146B43"
          : match.status === "INCOMPATIBLE"
            ? "#B42318"
            : "#B7791F",
      strokeWidth: (selected && pair(selected) === pair(match)) || proposedPairs.has(pair(match)) ? 3 : 1.5,
      strokeDasharray: match.status === "UNKNOWN" ? "6 4" : undefined,
      opacity: match.status === "VERIFIED" && !match.eligible ? 0.42 : 1,
    },
  }));

  return (
    <section className="lab-surface lab-graph" aria-label="Compatibility graph workspace">
      <div className="lab-section-head graph-toolbar">
        <div>
          <h2>Compatibility graph</h2>
          <p className="lab-note" role="status">
            {matches.length} {matches.length === 1 ? "relationship" : "relationships"}
          </p>
        </div>
        {actions}
      </div>

      <div className="lab-filter-row graph-filters">
        <label className="field">
          Asset
          <select
            value={assetFilter}
            onChange={(event) => {
              onAsset(event.target.value);
              setLimit(24);
            }}
          >
            <option value="">All assets</option>
            {graph.assets.map((asset) => (
              <option key={asset.id} value={asset.id}>
                {asset.tag} · {asset.role.toLowerCase()}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Component category
          <select
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              setLimit(24);
              onClear();
            }}
          >
            <option value="">All categories</option>
            {Object.entries(categories).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Relationship
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setLimit(24);
              onClear();
            }}
          >
            <option value="">All evidence states</option>
            <option value="VERIFIED">Verified</option>
            <option value="UNKNOWN">Unknown</option>
            <option value="INCOMPATIBLE">Incompatible</option>
          </select>
        </label>
      </div>

      {!!visible.length && (
        <details className="lab-accessible-edges">
          <summary>Inspect relationships as a list</summary>
          <ul>
            {visible.map((match) => {
              const isSelected = !!selected && pair(selected) === pair(match);
              return (
                <li key={pair(match)}>
                  <button type="button" aria-pressed={isSelected} onClick={() => onSelect(match)}>
                    {tags.get(match.donor_id)} → {tags.get(match.recipient_id)} · {categories[match.category]} ·{" "}
                    {match.status.toLowerCase()}
                  </button>
                  {isSelected && evidenceTarget && (
                    <a className="text-link" href={evidenceTarget}>
                      View selected evidence
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </details>
      )}

      <div className="lab-legend">
        <span>Donor parts</span>
        <span>Recipient positions</span>
        <span>
          <i /> Verified
        </span>
        <span>
          <i className="dashed" /> Unknown
        </span>
        <span>
          <i className="blocked" /> Incompatible
        </span>
        {proposed.length > 0 && (
          <span>
            <i className="proposed" /> Proposed transfer
          </span>
        )}
      </div>

      {nodes.length ? (
        <div className="lab-flow">
          <ReactFlow
            key={[category, status, assetFilter, limit].join(":")}
            nodes={nodes}
            edges={edges}
            fitView
            fitViewOptions={{ maxZoom: 1.15, padding: 0.2 }}
            minZoom={0.2}
            maxZoom={2}
            nodesDraggable={false}
            nodesConnectable={false}
            onNodeClick={(_, node) => onPart(node.id)}
            onEdgeClick={(_, edge) => {
              const match = visible.find((item) => pair(item) === edge.id);
              if (match) onSelect(match);
            }}
          >
            <Background gap={22} color="#cfd6dd" />
            <Controls showInteractive={false} />
          </ReactFlow>
        </div>
      ) : (
        <p className="lab-empty">
          No relationships in this view. Try another filter or record donor parts and failed or missing recipient positions.
        </p>
      )}

      {nodes.length > 0 && <p className="lab-note graph-image-note">Illustrative T480 thumbnails</p>}
      {matches.length > limit && (
        <button className="button secondary" type="button" onClick={() => setLimit(limit + 24)}>
          Show more relationships
        </button>
      )}
    </section>
  );
}

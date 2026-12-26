"use client";

import Image from "next/image";
import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import type { Device, Finding, PartTest, TestedCondition } from "@/lib/secondlife";

const markers: Record<string, { x: number; y: number; d: string }> = {
  display: { x: 341, y: 111, d: "M149 55L535 78 566 165 152 146Z" },
  keyboard: { x: 335, y: 223, d: "M148 191L524 211 474 258 108 230Z" },
  motherboard: { x: 238, y: 335, d: "M156 309L335 325 309 378 128 361Z" },
  fan: { x: 466, y: 331, d: "M430 332a34 21 0 1 0 68 0 34 21 0 1 0-68 0Z" },
  ram: { x: 247, y: 372, d: "M188 358L316 370 308 388 180 375Z" },
  storage: { x: 381, y: 356, d: "M347 341L425 348 416 372 337 364Z" },
  wireless: { x: 449, y: 373, d: "M434 356L470 360 463 379 426 375Z" },
  battery: { x: 279, y: 412, d: "M145 382L429 413 416 440 137 408Z" },
};

const photoMarkers: Record<string, [number, number]> = {
  battery: [65, 76],
  fan: [77, 29],
  ram: [55, 44],
  storage: [24, 48],
  wireless: [19, 30],
  motherboard: [34, 36],
};

export function ComponentExplorer({
  device,
  findings,
  tests,
  onTest,
}: {
  device: Device;
  findings?: Finding[];
  tests?: Record<string, PartTest>;
  onTest?: (partId: string, test: PartTest | null) => void;
}) {
  const reduced = useReducedMotion();
  const [selected, select] = useState(device.components[0]?.id);
  const [art, setArt] = useState<"photo" | "schematic">("photo");
  const part = device.components.find(({ id }) => id === selected) ?? device.components[0];
  if (!part) return null;
  const finding = findings?.find(({ component_id }) => component_id === part.id);
  const test = tests?.[part.id];
  const condition = finding?.condition ?? test?.condition ?? "UNTESTED";
  const photoAvailable = device.id === "thinkpad-t480";
  const usePhoto = photoAvailable && art === "photo" && !!photoMarkers[part.id];

  return (
    <section className="component-explorer" aria-label="Component explorer">
      {photoAvailable && (
        <div className="component-view-controls" aria-label="Component view">
          <button
            type="button"
            className="button sm secondary"
            aria-pressed={usePhoto}
            onClick={() => {
              if (!photoMarkers[part.id]) {
                const internal = device.components.find(({ id }) => photoMarkers[id]);
                if (internal) select(internal.id);
              }
              setArt("photo");
            }}
          >
            Internal view
          </button>
          <button
            type="button"
            className="button sm secondary"
            aria-pressed={!usePhoto}
            onClick={() => setArt("schematic")}
          >
            Full schematic
          </button>
        </div>
      )}

      <figure className="component-map">
        <div className="map-image">
          <Image
            src={usePhoto ? "/hardware/internal-layout.png" : device.illustration}
            width={usePhoto ? 1536 : 680}
            height={usePhoto ? 1024 : 500}
            sizes="(max-width: 760px) 100vw, 55vw"
            alt={
              usePhoto
                ? "Illustrative internal view of a laptop chassis"
                : "Schematic of the display, keyboard and internal laptop components"
            }
          />
          {!usePhoto && (
            <svg viewBox="0 0 680 500" className="map-outline" aria-hidden="true">
              {markers[part.id] && <path d={markers[part.id].d} />}
            </svg>
          )}
          {device.components.map(({ id, name }, index) => {
            const marker = markers[id];
            const location = usePhoto ? photoMarkers[id] : marker && [marker.x / 6.8, marker.y / 5];
            return (
              location && (
                <button
                  type="button"
                  key={id}
                  className="map-marker"
                  aria-label={`Locate ${name}`}
                  aria-pressed={id === part.id}
                  onClick={() => select(id)}
                  style={{ left: `${location[0]}%`, top: `${location[1]}%` }}
                >
                  {index + 1}
                </button>
              )
            );
          })}
        </div>
        <figcaption>
          {usePhoto
            ? "Generated illustration · Approximate locations. Use the model’s service documentation for repair."
            : "Schematic · Layout and fitted parts vary by configuration."}
        </figcaption>
      </figure>

      <div className="component-picker" aria-label="Select a component">
        {device.components.map(({ id, name }) => (
          <button type="button" key={id} aria-pressed={id === part.id} onClick={() => select(id)}>
            {name}
          </button>
        ))}
      </div>

      <motion.div
        key={part.id}
        initial={reduced ? false : { opacity: 0.75, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.16 }}
        className="component-detail"
        aria-live="polite"
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
          <h3>{part.name}</h3>
          <span className={`status-pill ${condition === "WORKING" ? "is-verified" : condition === "FAILED" ? "is-incompatible" : "is-unknown"}`}>
            {condition.toLowerCase()}
            {finding?.suspected ? " · suspected area" : ""}
          </span>
        </div>
        <p>{part.specification}</p>
        <details>
          <summary>Part identification, constraints and evidence</summary>
          <dl className="part-facts">
            <div>
              <dt>Interface and form</dt>
              <dd>{part.interface_form}</dd>
            </div>
            <div>
              <dt>Installed manufacturer part number</dt>
              <dd>{part.part_number ?? "Unknown. Check the original FRU."}</dd>
            </div>
            <div>
              <dt>Catalogue evidence</dt>
              <dd>Source verified · transfer compatibility unknown</dd>
            </div>
          </dl>
          {part.reference_frus.length > 0 && (
            <p>
              <strong>Documented FRU examples</strong> {part.reference_frus.join(", ")}. Confirm the exact unit before use.
            </p>
          )}
          <p>
            <strong>Replacement and recovery</strong> {part.constraint}
          </p>
          <p>
            {condition === "FAILED"
              ? "Exclude this part from reuse based on the reported failed test."
              : condition === "WORKING"
                ? "Potential recovery candidate. Verify the receiving device before a transfer."
                : "Inspect and test this part before considering reuse."}
          </p>
          <ul className="source-list">
            {part.source_ids.map((id) => (
              <li key={id}>
                <a href={device.sources[id].url} target="_blank" rel="noreferrer">
                  {device.sources[id].title}
                </a>
              </li>
            ))}
          </ul>
        </details>
      </motion.div>

      {onTest && (
        <fieldset className="component-test">
          <legend>Record an independent test of {part.name.toLowerCase()}</legend>
          <label htmlFor="test-condition">Observed condition</label>
          <select
            id="test-condition"
            value={test?.condition ?? ""}
            onChange={(event) => {
              const condition = event.target.value as TestedCondition | "";
              onTest(part.id, condition ? { condition, evidence: test?.evidence ?? "" } : null);
            }}
          >
            <option value="">No test result</option>
            <option value="WORKING">Working</option>
            <option value="DEGRADED">Degraded</option>
            <option value="FAILED">Failed</option>
          </select>
          {test && (
            <label className="field">
              What test confirmed this condition?
              <textarea
                rows={2}
                minLength={8}
                maxLength={240}
                value={test.evidence}
                onChange={(event) => onTest(part.id, { ...test, evidence: event.target.value })}
              />
            </label>
          )}
        </fieldset>
      )}
    </section>
  );
}

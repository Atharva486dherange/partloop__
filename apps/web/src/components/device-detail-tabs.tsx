"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, ShieldCheck } from "lucide-react";
import { ComponentExplorer } from "@/components/component-explorer";
import { assessmentHref, deviceVisual } from "@/lib/device-catalogue";
import { symptomOptions, type Device } from "@/lib/secondlife";

export function DeviceGallery({ device }: { device: Device }) {
  const views = [
    {
      id: "studio",
      label: "Studio view",
      src: deviceVisual(device),
      caption: "Illustrative device image · Verify your exact machine type.",
    },
    ...(device.id === "thinkpad-t480"
      ? [
          {
            id: "internal",
            label: "Internal chassis",
            src: "/hardware/internal-layout.png",
            caption: "Illustrative internal chassis layout · Components vary by SKU.",
          },
        ]
      : []),
    {
      id: "schematic",
      label: "Schematic",
      src: device.illustration,
      caption: "System schematic diagram · Approximate internal regions.",
    },
  ];

  const [selectedView, setSelectedView] = useState(0);
  const current = views[selectedView] ?? views[0];

  return (
    <div className="device-gallery">
      <div className="device-gallery-thumbs" role="group" aria-label="Device image angles">
        {views.map((view, idx) => (
          <button
            key={view.id}
            type="button"
            aria-label={view.label}
            aria-pressed={idx === selectedView}
            onClick={() => setSelectedView(idx)}
          >
            <Image src={view.src} width={120} height={84} alt="" />
          </button>
        ))}
      </div>
      <figure className="device-gallery-stage">
        <Image
          src={current.src}
          width={760}
          height={500}
          sizes="(max-width: 760px) 100vw, 48vw"
          alt={`Illustrative ${current.label.toLowerCase()} of a ${device.manufacturer} ${device.model}`}
          priority={selectedView === 0}
        />
        <figcaption>{current.caption}</figcaption>
      </figure>
    </div>
  );
}

const TABS = [
  { id: "symptoms", label: "Overview & Symptoms" },
  { id: "map", label: "Internal Component Map" },
  { id: "specs", label: "Specifications & Parts" },
  { id: "resources", label: "Repair Documentation" },
] as const;

export function DeviceDetailTabs({ device }: { device: Device }) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const syncHash = () => {
      if (window.location.hash === "#device-parts") setActive(2);
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);

  function onTabKeyDown(event: React.KeyboardEvent, idx: number) {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      setActive((idx + 1) % TABS.length);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      setActive((idx - 1 + TABS.length) % TABS.length);
    } else if (event.key === "Home") {
      event.preventDefault();
      setActive(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActive(TABS.length - 1);
    }
  }

  return (
    <div className="detail-tabs-wrap" id="device-parts">
      <div className="detail-tablist" role="tablist" aria-label="Device documentation sections">
        {TABS.map((tab, idx) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`tab-${tab.id}`}
            aria-selected={active === idx}
            tabIndex={active === idx ? 0 : -1}
            onClick={() => setActive(idx)}
            onKeyDown={(event) => onTabKeyDown(event, idx)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div
        role="tabpanel"
        aria-labelledby="tab-symptoms"
        hidden={active !== 0}
        className="tab-panel-card"
      >
        <div className="device-content">
          <section aria-labelledby="symptom-heading">
            <h2 id="symptom-heading">What’s going wrong?</h2>
            <div className="repair-topic-list">
              {symptomOptions
                .filter(([id]) => id !== "none")
                .map(([id, label]) => (
                  <Link href={assessmentHref(device.id, id)} key={id}>
                    <span>{label}</span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                ))}
            </div>
            <p className="catalogue-note">
              <ShieldCheck size={17} aria-hidden="true" />
              <span>
                The guided assessment checks for electrical and battery hazards before showing repair or recovery options.
              </span>
            </p>
          </section>

          <section aria-labelledby="source-heading">
            <h2 id="source-heading">Repair references</h2>
            <div className="repair-resource-list">
              {Object.values(device.sources)
                .slice(0, 4)
                .map((source) => (
                  <a key={source.url} href={source.url} target="_blank" rel="noreferrer">
                    <BookOpen size={17} aria-hidden="true" />
                    <span>{source.title}</span>
                  </a>
                ))}
            </div>
          </section>
        </div>
      </div>

      <div
        role="tabpanel"
        aria-labelledby="tab-map"
        hidden={active !== 1}
        className="tab-panel-card"
      >
        <h2>Internal component map</h2>
        <p className="catalogue-note" style={{ marginTop: "4px", marginBottom: "12px" }}>
          Click a numbered marker or component below to inspect its technical constraints and FRU guidance.
        </p>
        <ComponentExplorer device={device} />
      </div>

      <div
        role="tabpanel"
        aria-labelledby="tab-specs"
        hidden={active !== 2}
        className="tab-panel-card device-specs"
      >
        <h2>Specifications and parts</h2>
        <p className="catalogue-note" style={{ marginTop: "4px" }}>
          Options vary by machine configuration. Confirm the installed FRU and independent evidence before reuse.
        </p>
        <div className="spec-grid">
          {device.components.map((component) => (
            <details key={component.id} open>
              <summary>{component.name}</summary>
              <p>{component.specification}</p>
              <p>{component.constraint}</p>
              <p>
                <strong>Interface:</strong> {component.interface_form}
              </p>
              <p>
                <strong>Compatibility:</strong> Unknown without exact FRU match
              </p>
              {component.reference_frus.length > 0 && (
                <p>
                  <strong>Reference FRU examples:</strong> {component.reference_frus.join(", ")}
                </p>
              )}
              <ul className="source-list">
                {component.source_ids.map((id) => (
                  <li key={id}>
                    <a href={device.sources[id].url} target="_blank" rel="noreferrer">
                      {device.sources[id].title}
                    </a>
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      </div>

      <div
        role="tabpanel"
        aria-labelledby="tab-resources"
        hidden={active !== 3}
        className="tab-panel-card"
      >
        <h2>Verified technical manuals &amp; guides</h2>
        <p className="catalogue-note" style={{ marginTop: "4px", marginBottom: "14px" }}>
          Catalogue documentation verified on <time dateTime={device.verified_on}>{device.verified_on}</time>.
        </p>
        <div className="repair-resource-list">
          {Object.values(device.sources).map((source) => (
            <a key={source.url} href={source.url} target="_blank" rel="noreferrer">
              <BookOpen size={17} aria-hidden="true" />
              <span>{source.title}</span>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}

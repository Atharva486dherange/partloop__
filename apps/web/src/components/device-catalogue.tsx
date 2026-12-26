"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, CheckCircle2, Laptop, Search, SlidersHorizontal } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { DeviceSearch } from "@/components/device-search";
import { assessmentHref, deviceVisual } from "@/lib/device-catalogue";
import type { DeviceSummary } from "@/lib/secondlife";

export function DeviceCatalogue({
  devices,
  query,
}: {
  devices: DeviceSummary[];
  query: string;
}) {
  const reduced = useReducedMotion();
  const [selectedMakes, setSelectedMakes] = useState<string[]>([]);
  const [selectedVariants, setSelectedVariants] = useState<string[]>([]);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const filters = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 961px)");
    const syncDrawer = () => {
      if (filters.current) filters.current.open = desktop.matches;
    };
    syncDrawer();
    desktop.addEventListener("change", syncDrawer);
    return () => desktop.removeEventListener("change", syncDrawer);
  }, []);

  const makes = useMemo(
    () => [...new Set(devices.map((d) => d.manufacturer))].sort(),
    [devices],
  );
  const variants = useMemo(
    () => [...new Set(devices.flatMap((d) => d.variants))].sort(),
    [devices],
  );

  const filtered = useMemo(() => {
    return devices.filter((device) => {
      if (selectedMakes.length && !selectedMakes.includes(device.manufacturer)) return false;
      if (
        selectedVariants.length &&
        !device.variants.some((variant) => selectedVariants.includes(variant))
      ) {
        return false;
      }
      if (verifiedOnly && device.verification !== "VERIFIED") return false;
      return true;
    });
  }, [devices, selectedMakes, selectedVariants, verifiedOnly]);

  const returnQuery = query ? "?" + new URLSearchParams({ q: query }) : "";
  const hasFilters = selectedMakes.length > 0 || selectedVariants.length > 0 || verifiedOnly;

  function toggleValue(list: string[], value: string, setList: (next: string[]) => void) {
    setList(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  }

  function clearAllFilters() {
    setSelectedMakes([]);
    setSelectedVariants([]);
    setVerifiedOnly(false);
  }

  return (
    <div className="container">
      <nav className="breadcrumbs" aria-label="Breadcrumb" style={{ paddingTop: "24px", marginBottom: "8px" }}>
        <Link href="/">Home</Link>
        <span aria-current="page">Supported devices</span>
      </nav>

      <section className="catalogue-banner" aria-labelledby="directory-title">
        <div className="catalogue-banner-copy">
          <h1 id="directory-title">Find your device</h1>
          <p>Use the model name or machine type printed on your laptop.</p>
          <DeviceSearch id="catalogue-device-search" query={query} placeholder="Try ThinkPad T480 or 20L5" />
        </div>
        <figure className="catalogue-banner-media">
          <Image src="/hardware/repair-bench.webp" width={788} height={384}
            sizes="(max-width: 760px) 100vw, 40vw" alt="Technician inspecting memory inside an open laptop" />
          <figcaption>Illustrative workbench photo</figcaption>
        </figure>
      </section>

      <div className="catalogue-shell">
        <aside className="catalogue-sidebar" aria-label="Filter supported devices">
          <details className="catalogue-filter-drawer" ref={filters}>
            <summary>
              <span>Filters{hasFilters && ` (${selectedMakes.length + selectedVariants.length + Number(verifiedOnly)})`}</span>
              <SlidersHorizontal size={16} aria-hidden="true" />
            </summary>
            <div>
              {makes.length > 0 && (
                <fieldset className="catalogue-filter-group">
                  <legend>Manufacturer</legend>
                  {makes.map((make) => (
                    <label className="catalogue-filter-option" key={make}>
                      <span>
                        <input
                          type="checkbox"
                          checked={selectedMakes.includes(make)}
                          onChange={() => toggleValue(selectedMakes, make, setSelectedMakes)}
                        />
                        {make}
                      </span>
                      <span className="catalogue-filter-count">
                        {devices.filter((d) => d.manufacturer === make).length}
                      </span>
                    </label>
                  ))}
                </fieldset>
              )}

              {variants.length > 0 && (
                <fieldset className="catalogue-filter-group">
                  <legend>Machine type</legend>
                  {variants.map((variant) => (
                    <label className="catalogue-filter-option" key={variant}>
                      <span>
                        <input
                          type="checkbox"
                          checked={selectedVariants.includes(variant)}
                          onChange={() =>
                            toggleValue(selectedVariants, variant, setSelectedVariants)
                          }
                        />
                        {variant}
                      </span>
                      <span className="catalogue-filter-count">
                        {devices.filter((d) => d.variants.includes(variant)).length}
                      </span>
                    </label>
                  ))}
                </fieldset>
              )}

              <fieldset className="catalogue-filter-group">
                <legend>Catalogue evidence</legend>
                <label className="catalogue-filter-option">
                  <span>
                    <input
                      type="checkbox"
                      checked={verifiedOnly}
                      onChange={(event) => setVerifiedOnly(event.target.checked)}
                    />
                    Verified docs
                  </span>
                  <span className="catalogue-filter-count">
                    {devices.filter((d) => d.verification === "VERIFIED").length}
                  </span>
                </label>
              </fieldset>

              {hasFilters && (
                <button type="button" className="button sm secondary" onClick={clearAllFilters}>
                  Clear filters
                </button>
              )}
            </div>
          </details>
        </aside>

        <div className="catalogue-main">
          {devices.length === 0 ? (
            <div className="catalogue-empty">
              <Search size={24} aria-hidden="true" />
              <h2>No supported devices found</h2>
              <p>Check the model number on the device label or browse all supported laptops.</p>
              <div className="action-row">
                <Link href="/devices" className="button secondary">
                  Browse all laptops
                </Link>
              </div>
            </div>
          ) : filtered.length === 0 ? (
            <div className="catalogue-empty">
              <Search size={24} aria-hidden="true" />
              <h2>No devices match these filters</h2>
              <p>Clear the active sidebar filters to view all supported laptops.</p>
              <div className="action-row">
                <button type="button" className="button secondary" onClick={clearAllFilters}>
                  Clear filters
                </button>
                <Link href="/devices" className="button secondary">
                  Browse all laptops
                </Link>
              </div>
            </div>
          ) : (
            <section className="catalogue-results" aria-labelledby="catalogue-heading">
              <div className="catalogue-results-head">
                <h2 id="catalogue-heading">
                  <Laptop size={21} aria-hidden="true" /> Laptops
                </h2>
                <p role="status">
                  Showing {filtered.length} supported {filtered.length === 1 ? "model" : "models"}
                </p>
              </div>

              <div className="catalogue-grid">
                {filtered.map((device) => (
                  <motion.article
                    key={device.id}
                    className="catalogue-card"
                    whileHover={reduced ? undefined : { y: -2 }}
                    transition={{ duration: 0.16 }}
                  >
                    <figure>
                      <Image
                        src={deviceVisual(device)}
                        width={640}
                        height={420}
                        sizes="(max-width: 540px) 100vw, 340px"
                        alt={`Illustrative studio view of ${device.manufacturer} ${device.model}`}
                      />
                      <figcaption>Illustrative image</figcaption>
                    </figure>
                    <div className="catalogue-card-meta">
                      <span className="catalogue-card-make">{device.manufacturer}</span>
                      <span className="status-pill is-verified">
                        <CheckCircle2 size={12} aria-hidden="true" /> Verified documentation
                      </span>
                    </div>
                    <h3>
                      <Link href={`/devices/${device.id}${returnQuery}`}>
                        {device.manufacturer} {device.model}
                      </Link>
                    </h3>
                    <p className="catalogue-card-variants">
                      Machine types: {device.variants.join(" · ")}
                    </p>
                    <p className="catalogue-card-summary">{device.summary}</p>
                    <div className="catalogue-card-actions">
                      <Link
                        href={`/devices/${device.id}${returnQuery}`}
                        className="button sm primary"
                      >
                        View device <ArrowRight size={14} aria-hidden="true" />
                      </Link>
                      <Link href={assessmentHref(device.id)} className="button sm secondary">
                        Diagnose
                      </Link>
                    </div>
                  </motion.article>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Boxes, FileCheck2, Network, SlidersHorizontal } from "lucide-react";
import { recovery } from "@/lib/workspaces";

export const metadata: Metadata = { title: "Recovery Lab" };

const icons = [Boxes, Network, SlidersHorizontal, FileCheck2];

export default function Page() {
  return (
    <div className="recovery-desk">
      <header className="lab-topline">
        <div>
          <p className="eyebrow">
            <span /> Recovery Lab
          </p>
          <h1>One device can power another.</h1>
          <p>
            Identify tested working components from non-repairable donor laptops, verify compatibility evidence, and plan restorations within budget.
          </p>
        </div>
        <div className="action-row" style={{ marginTop: 0 }}>
          <Link className="button primary" href="/recovery/inventory">
            Open inventory <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link className="button secondary" href="/recovery/optimizer?scenario=demo">
            Try demo optimizer
          </Link>
        </div>
      </header>

      <section
        className="lab-surface"
        style={{
          marginTop: "18px",
          background: "var(--hw)",
          display: "grid",
          gridTemplateColumns: "minmax(0, 1.15fr) minmax(0, 1fr)",
          gap: "24px",
          alignItems: "center",
        }}
        aria-label="Donor-to-recipient workflow"
      >
        <div>
          <h2>Evidence-gated component reuse</h2>
          <p>
            PartLoop only proposes transfers backed by exact-FRU verification and independent component test records. Unknown or ambiguous part identities stay yellow and are never allocated by the solver.
          </p>
          <div className="action-row">
            <Link className="text-link" href="/recovery/explorer?scenario=demo">
              Inspect sample compatibility graph <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>
        <div
          className="match-connection-card"
          style={{ margin: 0, padding: "16px", background: "#ffffff" }}
        >
          <span>
            <Image src="/hardware/thinkpad-t480.png" width={88} height={60} alt="" />
            <strong>Donor laptop</strong>
            <br />
            <small className="lab-note">Cleared parts</small>
          </span>
          <span className="status-pill is-verified">Verified FRU →</span>
          <span>
            <Image src="/hardware/thinkpad-t480.png" width={88} height={60} alt="" />
            <strong>Recipient laptop</strong>
            <br />
            <small className="lab-note">Proposed restoration</small>
          </span>
        </div>
      </section>

      <div className="lab-overview">
        {recovery.steps.map((step, index) => {
          const Icon = icons[index];
          return (
            <Link className="lab-surface" key={step.slug} href={`/recovery/${step.slug}`}>
              <Icon size={22} aria-hidden="true" style={{ color: "var(--green)" }} />
              <h2>
                {index + 1}. {step.title}
              </h2>
              <p>{step.description}</p>
              <span className="text-link" style={{ marginTop: "8px" }}>
                Open <ArrowRight size={15} aria-hidden="true" />
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

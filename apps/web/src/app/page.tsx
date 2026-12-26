import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, Laptop, Layers, RefreshCw } from "lucide-react";
import { DeviceSearch } from "@/components/device-search";
import {
  ApproachSection,
  HardwareStory,
  LandingHeroCopy,
  LandingHeroVisual,
  RecoveryPreview,
  type Preview,
} from "@/components/landing-story";
import "./landing.css";

async function Demo() {
  let preview: Preview | null = null;
  try {
    const api = process.env.PARTLOOP_API_URL ?? "http://127.0.0.1:8000";
    const response = await fetch(new URL("/v1/recovery/demo/preview", api), {
      cache: "no-store",
      signal: AbortSignal.timeout(3500),
    });
    if (response.ok) preview = (await response.json()) as Preview;
  } catch {
    // Recovery Lab remains available from the preview link when the API is down.
  }
  return preview ? (
    <RecoveryPreview preview={preview} />
  ) : (
    <p role="status" className="note">
      The live optimization preview is temporarily unavailable.
    </p>
  );
}

export default function Home() {
  return (
    <div className="landing">
      <section className="landing-hero">
        <div className="container landing-hero-inner">
          <LandingHeroCopy>
            <p className="landing-dark-eyebrow">
              <span /> Repair · Recover · Reuse
            </p>
            <h1>
              Broken doesn’t
              <br />
              mean useless.
            </h1>
            <p className="landing-hero-lead">
              Diagnose what failed. Recover what still works. Give electronics another life.
            </p>
            <div className="landing-actions">
              <Link className="button landing-tan-btn" href="/devices">
                Find Your Device <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link className="button landing-outline-dark" href="/recovery">
                Explore Recovery Lab
              </Link>
            </div>
            <div className="landing-dark-pillars" aria-label="Platform capabilities">
              <div className="landing-dark-pillar">
                <RefreshCw size={20} strokeWidth={1.6} aria-hidden="true" />
                <div>
                  <strong>Extend</strong>
                  <span>device life</span>
                </div>
              </div>
              <div className="landing-dark-pillar">
                <Layers size={20} strokeWidth={1.6} aria-hidden="true" />
                <div>
                  <strong>Recover</strong>
                  <span>usable parts</span>
                </div>
              </div>
              <div className="landing-dark-pillar">
                <Laptop size={20} strokeWidth={1.6} aria-hidden="true" />
                <div>
                  <strong>Restore</strong>
                  <span>more devices</span>
                </div>
              </div>
            </div>
          </LandingHeroCopy>

          <LandingHeroVisual>
            <Image
              src="/hardware/hero-dark-exploded.jpg"
              width={552}
              height={407}
              sizes="(max-width: 860px) 100vw, 56vw"
              alt="Exploded dark studio laptop showing display, top deck, dual-fan motherboard with DDR4 RAM and NVMe SSD, battery, and lower chassis"
              priority
            />
            <figcaption>Illustrative studio hardware teardown</figcaption>
          </LandingHeroVisual>
        </div>
      </section>

      <ApproachSection />

      <HardwareStory />

      <section className="container landing-section landing-find" id="find-device">
        <h2>Find your device</h2>
        <p className="lede">
          Select a supported laptop model to diagnose issues, verify component specifications, or recover parts.
        </p>
        <DeviceSearch
          id="home-device-search"
          placeholder="Search by manufacturer, model, or machine type (e.g. Lenovo ThinkPad T480)..."
        />
        <div className="discovery-categories" aria-label="Supported categories">
          <Link className="discovery-cat" href="/devices?q=Lenovo">
            <Image src="/hardware/thinkpad-t480.png" width={168} height={116} alt="" />
            <div>
              <strong>Lenovo laptops</strong>
              <span>ThinkPad T480 (20L5 / 20L6)</span>
            </div>
          </Link>
          <Link className="discovery-cat" href="/devices">
            <Image src="/hardware/hero-open.jpg" width={168} height={116} alt="" />
            <div>
              <strong>Device directory</strong>
              <span>View all documented models</span>
            </div>
          </Link>
          <Link className="discovery-cat" href="/recovery/explorer">
            <Image src="/hardware/parts-ram-ssd.jpg" width={168} height={116} alt="" />
            <div>
              <strong>Component recovery</strong>
              <span>Inspect donor compatibility graph</span>
            </div>
          </Link>
        </div>
      </section>

      <section className="container landing-duo" aria-label="Choose a workspace">
        <article className="landing-panel">
          <Image
            src="/hardware/repair-bench.webp"
            width={788}
            height={384}
            sizes="(max-width: 860px) 100vw, 24vw"
            alt="Precision screwdriver and gloved technician lifting a memory module from a laptop chassis"
          />
          <div>
            <p className="eyebrow">
              <span /> SecondLife
            </p>
            <h3>Diagnose &amp; Repair</h3>
            <p>
              Step through symptoms and safety screening one decision at a time using verified repair manuals.
            </p>
            <Link className="text-link" href="/secondlife">
              Start diagnosis <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </article>

        <article className="landing-panel is-slate">
          <Image
            src="/hardware/parts-ram-ssd.jpg"
            width={1024}
            height={768}
            sizes="(max-width: 860px) 100vw, 24vw"
            alt="Recovered DDR4 memory module and M.2 solid-state drive on a neutral surface"
          />
          <div>
            <p className="eyebrow">
              <span /> Recovery Lab
            </p>
            <h3>Recover &amp; Reuse</h3>
            <p>
              Trace exact-FRU evidence between donor and recipient laptops before allocating spares across inventory.
            </p>
            <Link className="text-link" href="/recovery">
              Open Recovery Lab <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </article>
      </section>

      <div className="container">
        <section className="landing-opt" aria-labelledby="landing-opt-heading">
          <Suspense fallback={<p role="status">Loading the recovery comparison…</p>}>
            <Demo />
          </Suspense>
          <div className="landing-opt-copy">
            <p className="eyebrow">
              <span /> Optimization · synthetic demonstration
            </p>
            <h2 id="landing-opt-heading">Smarter reuse, real impact.</h2>
            <p>
              Computed live over a synthetic 12-device fixture at the same ₹400 budget. Proposed transfers only — no physical devices have been repaired.
            </p>
            <Link className="button primary" href="/recovery/optimizer?scenario=demo">
              Run the optimization <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}

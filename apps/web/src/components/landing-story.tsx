"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Laptop, Puzzle, RefreshCw, Search, Wrench } from "lucide-react";
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { categories, type Category } from "@/lib/recovery";
import { currencyLabel } from "@/lib/secondlife";

type LayerKey =
  | "display"
  | "keyboard"
  | "cooling"
  | "board"
  | "ram"
  | "storage"
  | "battery"
  | "chassis";

interface LayerSpec {
  id: LayerKey;
  label: string;
  buttonLabel: string;
  purpose: string;
  recoverable: boolean;
  file: string;
  left: number;
  top: number;
  width: number;
  dyAssembled: number;
  z: number;
  spotX: number;
  spotY: number;
}

const LAYERS: LayerSpec[] = [
  {
    id: "display",
    label: "Display assembly",
    buttonLabel: "Display",
    purpose: "Screen, webcam module, and display cables carried inside the lid.",
    recoverable: false,
    file: "/hardware/layers/display.webp",
    left: 175,
    top: 14,
    width: 551,
    dyAssembled: 0,
    z: 3,
    spotX: 555,
    spotY: 42,
  },
  {
    id: "keyboard",
    label: "Keyboard & top case",
    buttonLabel: "Keyboard",
    purpose: "Six-row input assembly, trackpad, and palm-rest enclosure.",
    recoverable: false,
    file: "/hardware/layers/keyboard.webp",
    left: 10,
    top: 190,
    width: 658,
    dyAssembled: 0,
    z: 9,
    spotX: 18,
    spotY: 215,
  },
  {
    id: "cooling",
    label: "Cooling assembly",
    buttonLabel: "Cooling",
    purpose: "Blower fans and copper heat-pipe module that transfers processor heat.",
    recoverable: false,
    file: "/hardware/layers/cooling.webp",
    left: 75,
    top: 300,
    width: 606,
    dyAssembled: -100,
    z: 7,
    spotX: 555,
    spotY: 315,
  },
  {
    id: "board",
    label: "System board",
    buttonLabel: "Motherboard",
    purpose: "Connects the processor, memory controller, storage lanes, and ports.",
    recoverable: false,
    file: "/hardware/layers/board.webp",
    left: 68,
    top: 380,
    width: 613,
    dyAssembled: -190,
    z: 6,
    spotX: 14,
    spotY: 408,
  },
  {
    id: "ram",
    label: "Memory",
    buttonLabel: "Memory",
    purpose: "Temporarily holds what your apps are using.",
    recoverable: true,
    file: "/hardware/layers/ram.webp",
    left: 162,
    top: 482,
    width: 367,
    dyAssembled: -290,
    z: 5,
    spotX: 60,
    spotY: 495,
  },
  {
    id: "storage",
    label: "Storage (SSD)",
    buttonLabel: "Storage",
    purpose: "Holds files and installed software. Wipe personal data before reusing elsewhere.",
    recoverable: true,
    file: "/hardware/layers/ssd.webp",
    left: 410,
    top: 550,
    width: 198,
    dyAssembled: -345,
    z: 4,
    spotX: 555,
    spotY: 545,
  },
  {
    id: "battery",
    label: "Battery pack",
    buttonLabel: "Battery",
    purpose: "Powers portable operation. Eligibility requires healthy cells and verified safety.",
    recoverable: false,
    file: "/hardware/layers/battery.webp",
    left: 36,
    top: 552,
    width: 625,
    dyAssembled: -360,
    z: 2,
    spotX: 18,
    spotY: 600,
  },
  {
    id: "chassis",
    label: "Lower chassis",
    buttonLabel: "Chassis",
    purpose: "Structural base enclosure, mounting bosses, and bottom cover.",
    recoverable: false,
    file: "/hardware/layers/chassis.webp",
    left: 12,
    top: 612,
    width: 647,
    dyAssembled: -420,
    z: 1,
    spotX: 545,
    spotY: 718,
  },
];

const STAGES = [
  { title: "Broken", description: "A laptop may fail to boot while most modular parts still work.", anchor: 0.06 },
  { title: "Discover", description: "Separate the layers to inspect every internal subsystem.", anchor: 0.36 },
  { title: "Recover", description: "Highlight independently tested modules ready for salvage.", anchor: 0.62 },
  { title: "Restore", description: "Allocate verified working parts to revive compatible laptops.", anchor: 0.92 },
] as const;

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(2 - 2 * t, 2) / 2);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

function AnimatedHardwareLayer({
  layer,
  progress,
  manualOpen,
  reducedMotion,
  stageIndex,
  picking,
  selectedId,
  isPinned,
  onPin,
  onHover,
  spotsVisible,
}: {
  layer: LayerSpec;
  progress: MotionValue<number>;
  manualOpen: MotionValue<number>;
  reducedMotion: boolean;
  stageIndex: number;
  picking: boolean;
  selectedId: LayerKey | null;
  isPinned: boolean;
  onPin: () => void;
  onHover: (id: LayerKey | null) => void;
  spotsVisible: MotionValue<number>;
}) {
  const isTransferable = layer.id === "ram" || layer.id === "storage";
  const tx = (layer.id === "ram" ? 550 : 655) - (layer.left + layer.width / 2);
  const ty = 585 - (layer.top + 32);

  const y = useTransform([progress, manualOpen], ([p, m]: number[]) => {
    if (reducedMotion) return 0;
    const scrollOpen = easeInOut(clamp01((p - 0.08) / 0.16));
    const open = Math.max(scrollOpen, m);
    const give = easeInOut(clamp01((p - 0.72) / 0.22));
    return layer.dyAssembled * (1 - open) + (isTransferable ? ty * give : 0);
  });

  const x = useTransform(progress, (p) => {
    if (reducedMotion || !isTransferable) return 0;
    return tx * easeInOut(clamp01((p - 0.72) / 0.22));
  });

  const scale = useTransform(progress, (p) => {
    if (reducedMotion || !isTransferable) return 1;
    const give = easeInOut(clamp01((p - 0.72) / 0.22));
    return 1 - (layer.id === "ram" ? 0.65 : 0.52) * give;
  });

  const opacity = useTransform(progress, (p) => {
    const isSelected = selectedId === layer.id;
    if (picking) return isSelected ? 1 : 0.35;
    if (reducedMotion) return 1;
    if (p >= 0.45 && p < 0.72) return isTransferable ? 1 : 0.58;
    if (p >= 0.72 && !isTransferable) {
      const give = easeInOut(clamp01((p - 0.72) / 0.22));
      return 1 - 0.62 * give;
    }
    return 1;
  });

  const isSelected = selectedId === layer.id;

  return (
    <>
      <motion.div
        className="hardware-layer"
        data-selected={isSelected ? "true" : "false"}
        style={{
          left: `${layer.left}px`,
          top: `${layer.top}px`,
          width: `${layer.width}px`,
          zIndex: stageIndex === 3 && isTransferable ? 12 : layer.z,
          x,
          y,
          scale,
          opacity,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={layer.file} alt="" loading="eager" />
      </motion.div>

      <motion.div
        className="hardware-spot-wrap"
        style={{
          left: `${layer.spotX}px`,
          top: `${layer.spotY}px`,
          y: reducedMotion ? 0 : y,
          opacity: spotsVisible,
        }}
      >
        <button
          type="button"
          className="hardware-spot"
          data-recoverable={layer.recoverable ? "true" : "false"}
          aria-label={`Explore ${layer.buttonLabel.toLowerCase()}`}
          aria-pressed={isPinned}
          onClick={onPin}
          onMouseEnter={() => onHover(layer.id)}
          onMouseLeave={() => onHover(null)}
          onFocus={() => onHover(layer.id)}
          onBlur={() => onHover(null)}
        >
          <i aria-hidden="true" />
          <span>{layer.buttonLabel}</span>
        </button>
      </motion.div>
    </>
  );
}

export function LandingHeroCopy({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className="landing-hero-copy"
      initial={reduced ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.42, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

export function LandingHeroVisual({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <motion.figure
      className="landing-hero-media"
      initial={reduced ? false : { opacity: 0, scale: 0.985 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5, delay: 0.06, ease: "easeOut" }}
    >
      {children}
    </motion.figure>
  );
}

const APPROACH_STEPS = [
  { icon: Search, title: "Identify", desc: "Understand the issue" },
  { icon: Wrench, title: "Diagnose", desc: "Find what failed" },
  { icon: RefreshCw, title: "Recover", desc: "Spot reusable parts" },
  { icon: Puzzle, title: "Match", desc: "Check compatibility" },
  { icon: Laptop, title: "Restore", desc: "Bring devices back" },
] as const;

export function ApproachSection() {
  const reduced = useReducedMotion();

  return (
    <section className="landing-approach" aria-labelledby="approach-heading">
      <div className="landing-approach-visual" aria-hidden="true">
        <Image
          src="/hardware/approach-corner.jpg"
          width={326}
          height={219}
          alt=""
        />
      </div>
      <div className="landing-approach-body">
        <p className="landing-approach-kicker">THE PARTLOOP APPROACH</p>
        <h2 id="approach-heading">From diagnosis to restoration.</h2>
        <ol className="approach-steps">
          {APPROACH_STEPS.map((step, index) => {
            const Icon = step.icon;
            return (
              <motion.li
                key={step.title}
                initial={reduced ? false : { opacity: 0, y: 8 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.28, delay: reduced ? 0 : index * 0.05 }}
              >
                <div className="approach-node">
                  <span className="approach-icon">
                    <Icon size={20} strokeWidth={1.6} aria-hidden="true" />
                  </span>
                  <strong>{step.title}</strong>
                  <span>{step.desc}</span>
                </div>
                {index < APPROACH_STEPS.length - 1 && (
                  <ArrowRight className="approach-arrow" size={16} aria-hidden="true" />
                )}
              </motion.li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

export function HardwareStory() {
  const storyRef = useRef<HTMLElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const [stageIndex, setStageIndex] = useState(0);
  const [pinnedPart, setPinnedPart] = useState<LayerKey | null>(null);
  const [hoveredPart, setHoveredPart] = useState<LayerKey | null>(null);
  const [canvasScale, setCanvasScale] = useState(1);
  const manualOpen = useMotionValue(0);

  const { scrollYProgress } = useScroll({
    target: storyRef,
    offset: ["start 80%", "end end"],
  });

  const activePartId = hoveredPart ?? pinnedPart;
  const activeLayer = LAYERS.find((layer) => layer.id === activePartId) ?? null;
  const staticMode = Boolean(shouldReduceMotion);

  useEffect(() => {
    const controls = animate(manualOpen, pinnedPart || staticMode ? 1 : 0, {
      duration: staticMode ? 0 : 0.2,
      ease: "easeOut",
    });
    return () => controls.stop();
  }, [manualOpen, pinnedPart, staticMode]);

  const spotsVisible = useTransform([scrollYProgress, manualOpen], ([p, m]: number[]) => {
    if (staticMode || m > 0.5) return 1;
    if (p >= 0.72) return Math.max(0, 1 - (p - 0.72) / 0.08);
    if (p >= 0.2) return Math.min(1, (p - 0.2) / 0.1);
    return 0;
  });

  const recipientOpacity = useTransform(scrollYProgress, [0.72, 0.88], [0, 1]);
  const recipientY = useTransform(scrollYProgress, [0.72, 0.88], [16, 0]);

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    if (staticMode) return;
    const next = latest < 0.16 ? 0 : latest < 0.45 ? 1 : latest < 0.72 ? 2 : 3;
    setStageIndex((prev) => (prev === next ? prev : next));
  });

  useEffect(() => {
    const node = wrapRef.current;
    if (!node) return;
    const updateScale = () => {
      const next = Math.min(1, node.clientWidth / 720, Math.max(360, node.clientHeight) / 790);
      setCanvasScale(Number(next.toFixed(3)));
    };
    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  function jumpToStage(index: number) {
    setStageIndex(index);
    const el = storyRef.current;
    if (!el || staticMode) return;
    const rect = el.getBoundingClientRect();
    const scrollMax = Math.max(1, el.offsetHeight - window.innerHeight + 68);
    const targetTop = window.scrollY + rect.top - 68 + scrollMax * STAGES[index].anchor;
    window.scrollTo({ top: targetTop, behavior: "smooth" });
  }

  return (
    <section
      className="story-band"
      id="how-it-works"
      ref={storyRef}
      aria-label="How PartLoop works"
    >
      <div className="container story-pin">
        <div className="story-copy">
          <div className="story-progress-badge" aria-hidden="true">
            <span>0{(pinnedPart && stageIndex === 0 ? 1 : stageIndex) + 1} / 04</span>
            <div className="story-progress-track">
              {STAGES.map((stage, idx) => (
                <i
                  key={stage.title}
                  data-active={idx <= (pinnedPart && stageIndex === 0 ? 1 : stageIndex) ? "true" : "false"}
                />
              ))}
            </div>
          </div>
          <p className="eyebrow">
            <span /> The PartLoop process
          </p>
          <h2>One broken device. More possibilities than you think.</h2>
          <p className="story-sub">
            A failed laptop still holds independently testable parts. Select any layer to see what it does.
          </p>

          <div className="hardware-part-list" role="group" aria-label="Laptop components">
            {LAYERS.map((layer) => (
              <button
                key={layer.id}
                type="button"
                aria-pressed={pinnedPart === layer.id}
                onClick={() => setPinnedPart((prev) => (prev === layer.id ? null : layer.id))}
                onMouseEnter={() => setHoveredPart(layer.id)}
                onMouseLeave={() => setHoveredPart(null)}
              >
                {layer.buttonLabel}
              </button>
            ))}
          </div>

          <div className="story-readout" aria-live="polite">
            {activeLayer ? (
              <>
                <span className="story-readout-tag">
                  {activeLayer.recoverable ? "Commonly recoverable" : "System subsystem"}
                </span>
                <h3>{activeLayer.label}</h3>
                <p>{activeLayer.purpose}</p>
              </>
            ) : (
              <>
                <span className="story-readout-tag">Interactive hardware diagram</span>
                <h3>Scroll to open the laptop</h3>
                <p>Select any component above or on the exploded model to inspect what it does.</p>
              </>
            )}
          </div>
        </div>

        <div className="story-stage-wrap" ref={wrapRef}>
          <div
            className="hardware-open"
            style={{ width: `${720 * canvasScale}px`, height: `${790 * canvasScale}px` }}
          >
            <div
              className="hardware-stage-canvas"
              data-picking={activePartId ? "true" : "false"}
              style={{ transform: `scale(${canvasScale})` }}
            >
              {LAYERS.map((layer) => (
                <AnimatedHardwareLayer
                  key={layer.id}
                  layer={layer}
                  progress={scrollYProgress}
                  manualOpen={manualOpen}
                  reducedMotion={staticMode}
                  stageIndex={stageIndex}
                  picking={Boolean(activePartId)}
                  selectedId={activePartId}
                  isPinned={pinnedPart === layer.id}
                  onPin={() => setPinnedPart((prev) => (prev === layer.id ? null : layer.id))}
                  onHover={setHoveredPart}
                  spotsVisible={spotsVisible}
                />
              ))}

              <motion.div
                className="story-recipient"
                style={{
                  opacity: staticMode ? (stageIndex === 3 ? 1 : 0) : recipientOpacity,
                  y: staticMode ? 0 : recipientY,
                }}
              >
                <Image
                  src="/hardware/thinkpad-t480.png"
                  width={360}
                  height={240}
                  alt="Illustrative recipient laptop awaiting verified parts"
                />
                <strong>Proposed restoration</strong>
                <span>Verified RAM &amp; SSD allocated to recipient</span>
              </motion.div>
            </div>
          </div>
        </div>

        <ol className="story-steps" aria-label="Disassembly stages">
          {STAGES.map((stage, idx) => {
            const visualStage = pinnedPart && stageIndex === 0 ? 1 : stageIndex;
            return (
              <li
                key={stage.title}
                data-active={idx === visualStage ? "true" : "false"}
                aria-current={idx === visualStage ? "step" : undefined}
              >
                <button type="button" onClick={() => jumpToStage(idx)}>
                  <span className="story-step-num" aria-hidden="true">
                    {idx + 1}
                  </span>
                  <span>
                    <span className="story-step-title">{stage.title}</span>
                    <span className="story-step-desc">{stage.description}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

type Outcome = {
  restored: number;
  cost_minor: number;
  transfers: { donor: string; recipient: string; category: Category }[];
};
export type Preview = { asset_count: number; budget_minor: number; baseline: Outcome; optimized: Outcome };

function LaptopIconRow({ count }: { count: number }) {
  const shown = count > 0 ? Array.from({ length: count }, (_, idx) => idx) : [-1];
  return (
    <div className="laptop-icon-row" aria-hidden="true">
      {shown.map((item) => (
        <div className="mini-laptop" key={item}>
          <div className={`mini-laptop-screen ${item >= 0 ? "is-ok" : ""}`}>
            {item >= 0 ? "✓" : "!"}
          </div>
          <div className="mini-laptop-base" />
        </div>
      ))}
    </div>
  );
}

export function RecoveryPreview({ preview }: { preview: Preview }) {
  const [strategy, select] = useState<"baseline" | "optimized">("optimized");
  const money = (amount: number) => currencyLabel(amount, "INR");

  return (
    <div className="landing-preview">
      <div className="landing-strategies" aria-label="Compare recovery strategies">
        {(["baseline", "optimized"] as const).map((key) => {
          const plan = preview[key];
          const label = key === "baseline" ? "Greedy allocation" : "PartLoop optimization";
          return (
            <button
              key={key}
              type="button"
              className={`landing-strategy-card ${key === "optimized" ? "is-optimized" : ""}`}
              aria-pressed={key === strategy}
              onClick={() => select(key)}
            >
              <LaptopIconRow count={plan.restored} />
              <span className="strategy-pill">{label}</span>
              <strong>
                {plan.restored} proposed {plan.restored === 1 ? "restoration" : "restorations"}
              </strong>
              <small>
                {money(plan.cost_minor)} of {money(preview.budget_minor)} budget
              </small>
            </button>
          );
        })}
      </div>

      <motion.ul
        key={strategy}
        initial={{ opacity: 0.7, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        aria-label="Proposed transfers"
        className="landing-transfers"
      >
        {preview[strategy].transfers.map(({ donor, recipient, category }) => (
          <li key={`${donor}:${recipient}:${category}`}>
            <span className="landing-transfer-device">
              <Image src="/hardware/thinkpad-t480.png" width={54} height={36} alt="" />
              <strong>{donor}</strong>
            </span>
            <span className="landing-transfer-part">
              {categories[category]} <ArrowRight size={15} aria-hidden="true" />
            </span>
            <span className="landing-transfer-device">
              <Image src="/hardware/thinkpad-t480.png" width={54} height={36} alt="" />
              <strong>{recipient}</strong>
            </span>
          </li>
        ))}
      </motion.ul>
      {preview[strategy].transfers.length === 0 && (
        <p className="note">No transfers proposed at this budget.</p>
      )}
    </div>
  );
}

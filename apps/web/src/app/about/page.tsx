import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export const metadata: Metadata = { title: "About" };

export default function About() {
  return (
    <section className="container about section-pad">
      <p className="eyebrow"><span /> About PartLoop</p>
      <h1>Repair and recovery, guided by evidence.</h1>
      <p className="lede">PartLoop is an electronics circularity project for GenHacks 2026. It brings single-device assessment and multi-device component recovery into one place.</p>
      <div className="about-details">
        <h2>What you can explore now</h2>
        <p>Assess a Lenovo ThinkPad T480 in SecondLife. In Recovery Lab, compare recovery plans using verified parts, recorded conditions, and a budget.</p>
        <h2>How PartLoop makes decisions</h2>
        <p>Compatibility requires evidence for the exact part and device revision. SecondLife checks for reported hazards before opening component review and links to verified repair documentation.</p>
        <div className="action-row">
          <Link className="button primary" href="/secondlife">SecondLife <ArrowRight size={17} aria-hidden="true" /></Link>
          <Link className="button secondary" href="/recovery">Recovery Lab <ArrowRight size={17} aria-hidden="true" /></Link>
        </div>
      </div>
    </section>
  );
}

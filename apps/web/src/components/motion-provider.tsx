"use client";

import { MotionConfig } from "framer-motion";

/** Ensures all Framer Motion animations respect system reduced-motion settings. */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

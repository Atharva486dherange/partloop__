import type { Metadata } from "next";
import { MotionProvider } from "@/components/motion-provider";
import { Footer, SiteHeader } from "@/components/site-chrome";
import "./globals.css";
import "./repair.css";

export const metadata: Metadata = {
  title: { default: "PartLoop | Electronics repair and recovery", template: "%s | PartLoop" },
  description: "Diagnose what failed, verify compatible parts, and recover components across laptops.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <MotionProvider>
          <a className="skip-link" href="#main">Skip to content</a>
          <SiteHeader />
          <main id="main" tabIndex={-1}>{children}</main>
          <Footer />
        </MotionProvider>
      </body>
    </html>
  );
}

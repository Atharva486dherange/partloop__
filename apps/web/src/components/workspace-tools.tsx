"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, useRef } from "react";
import { Mic } from "lucide-react";
import type { Workspace } from "@/lib/workspaces";
import { CopilotContext, type CopilotHandler } from "./copilot-context";
import { ServiceStatus } from "./service-status";
import { VoiceCopilot } from "./voice-copilot";

export function WorkspaceTools({ workspace, children }: { workspace: Workspace; children: React.ReactNode }) {
  const pathname = usePathname();
  const copilotRef = useRef<CopilotHandler | null>(null);
  const copilot = useMemo(
    () => ({
      register: (handler: CopilotHandler | null) => {
        copilotRef.current = handler;
      },
      run: (command: string) => copilotRef.current?.(command),
    }),
    [],
  );

  const links = [
    { title: "Overview", href: workspace.base, command: "overview" },
    ...workspace.steps.map((step) => ({
      title: step.title,
      href: `${workspace.base}/${step.slug}`,
      command: step.slug,
    })),
  ];
  const current = links.find((link) => link.href === pathname) ?? links[0];

  return (
    <>
      <div className="workspace-top">
        <p>{workspace.name}</p>
        <ServiceStatus />
      </div>
      <CopilotContext.Provider value={copilot}>
        <div className="workspace-header-bar">
          <nav className="workspace-nav" aria-label={`${workspace.name} sections`}>
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={link.href === pathname ? "page" : undefined}
              >
                {link.title}
              </Link>
            ))}
          </nav>
        </div>
        <div className="workspace-content">{children}</div>
        <div style={{ marginTop: "24px" }}>
          {workspace.base === "/recovery" ? (
            <details className="workspace-voice-disclosure">
              <summary>
                <Mic size={15} aria-hidden="true" /> Voice Copilot
              </summary>
              <VoiceCopilot key={current.href} name={workspace.name} page={current.title} links={links} />
            </details>
          ) : (
            <VoiceCopilot key={current.href} name={workspace.name} page={current.title} links={links} />
          )}
        </div>
      </CopilotContext.Provider>
    </>
  );
}

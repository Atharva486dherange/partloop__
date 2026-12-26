import Link from "next/link";
import { ArrowRight, ClipboardList, Info } from "lucide-react";
import { WorkspaceTools } from "./workspace-tools";
import type { Workspace } from "@/lib/workspaces";

export function WorkspaceLayout({ workspace, children }: { workspace: Workspace; children: React.ReactNode }) {
  return (
    <div className={"container workspace section-pad " + (workspace.base === "/recovery" ? "recovery-shell" : "secondlife-shell")}>
      <WorkspaceTools workspace={workspace}>{children}</WorkspaceTools>
    </div>
  );
}

export function WorkspaceOverview({ workspace }: { workspace: Workspace }) {
  return (
    <>
      <h1>{workspace.name}</h1>
      <p className="lede">{workspace.description}</p>
      <div className="stage-list">
        {workspace.steps.map((step) => (
          <Link key={step.slug} href={`${workspace.base}/${step.slug}`}>
            <div><h2>{step.title}</h2><p>{step.description}</p></div>
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        ))}
      </div>
    </>
  );
}

export function Stage({ workspace, slug }: { workspace: Workspace; slug: string }) {
  const step = workspace.steps.find((candidate) => candidate.slug === slug);
  if (!step) return null;
  return (
    <>
      <h1>{step.title}</h1>
      <p className="lede">{step.description}</p>
      <div className="empty-state">
        <ClipboardList size={28} aria-hidden="true" />
        <h2>Nothing to review yet</h2>
        <p>{step.empty}</p>
      </div>
      {step.slug === "explorer" && (
        <p className="module-note"><Info size={16} aria-hidden="true" /> Only verified matches are eligible for transfer planning.</p>
      )}
    </>
  );
}

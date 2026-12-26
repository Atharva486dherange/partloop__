import type { Metadata } from "next";
import { WorkspaceOverview } from "@/components/workspace";
import { secondLife } from "@/lib/workspaces";

export const metadata: Metadata = { title: "SecondLife" };

export default function Page() {
  return <WorkspaceOverview workspace={secondLife} />;
}

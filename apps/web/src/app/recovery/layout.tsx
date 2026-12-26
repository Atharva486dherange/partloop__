import { WorkspaceLayout } from "@/components/workspace";
import { recovery } from "@/lib/workspaces";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <WorkspaceLayout workspace={recovery}>{children}</WorkspaceLayout>;
}

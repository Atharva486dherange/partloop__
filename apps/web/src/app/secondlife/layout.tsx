import { WorkspaceLayout } from "@/components/workspace";
import { secondLife } from "@/lib/workspaces";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <WorkspaceLayout workspace={secondLife}>{children}</WorkspaceLayout>;
}

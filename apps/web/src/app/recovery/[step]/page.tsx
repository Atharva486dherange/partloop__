import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RecoveryDesk } from "@/components/recovery-desk";
import { recovery } from "@/lib/workspaces";

type Props = { params: Promise<{ step: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return recovery.steps.map(({ slug }) => ({ step: slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { step } = await params;
  const current = recovery.steps.find(({ slug }) => slug === step);
  if (!current) notFound();
  return { title: `${current.title} · Recovery Lab` };
}

export default async function Page({ params }: Props) {
  const { step } = await params;
  if (step !== "inventory" && step !== "explorer" && step !== "optimizer" && step !== "report") notFound();
  const title = recovery.steps.find(({ slug }) => slug === step)?.title;
  return (
    <Suspense fallback={<><h1>{title}</h1><p className="lede" role="status">Loading Recovery Lab…</p></>}>
      <RecoveryDesk key={step} view={step} />
    </Suspense>
  );
}

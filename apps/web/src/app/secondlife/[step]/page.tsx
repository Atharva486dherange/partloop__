import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AssessmentWizard } from "@/components/assessment-wizard";
import { AssessmentResults } from "@/components/assessment-results";
import { secondLife } from "@/lib/workspaces";

type Props = { params: Promise<{ step: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return secondLife.steps.map(({ slug }) => ({ step: slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { step } = await params;
  const current = secondLife.steps.find(({ slug }) => slug === step);
  if (!current) notFound();
  return { title: `${current.title} · SecondLife` };
}

export default async function Page({ params }: Props) {
  const { step } = await params;
  if (step !== "assessment" && step !== "results") notFound();
  const title = step === "assessment" ? "Assessment" : "Results";
  return (
    <Suspense fallback={<><h1>{title}</h1><p className="lede" role="status">Loading…</p></>}>
      {step === "assessment" ? <AssessmentWizard /> : <AssessmentResults />}
    </Suspense>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { DeviceCatalogue } from "@/components/device-catalogue";
import { DeviceSearch } from "@/components/device-search";
import { searchDevices } from "@/lib/catalogue-server";

export const metadata: Metadata = { title: "Find your device" };

export default async function Devices({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const { q } = await searchParams;
  const query = (typeof q === "string" ? q : q?.[0] ?? "").trim().slice(0, 80);
  const result = await searchDevices(query);

  if (result.status !== "ready") {
    return (
      <section className="container public-page">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span aria-current="page">Supported devices</span>
        </nav>
        <h1>Find your device</h1>
        <p className="lede">Search by manufacturer, model, or machine type.</p>
        <div style={{ marginTop: "16px", maxWidth: "640px" }}>
          <DeviceSearch key={query} id="catalogue-device-search" query={query} />
        </div>
        <div className="catalogue-empty" role="alert">
          <h2>Device catalogue unavailable</h2>
          <p>PartLoop couldn’t reach its catalogue. Try the search again in a moment.</p>
        </div>
      </section>
    );
  }

  return <DeviceCatalogue key={query} devices={result.data} query={query} />;
}

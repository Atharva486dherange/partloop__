import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { DeviceDetailTabs, DeviceGallery } from "@/components/device-detail-tabs";
import { getDevice } from "@/lib/catalogue-server";
import { assessmentHref } from "@/lib/device-catalogue";

type Props = {
  params: Promise<{ deviceId: string }>;
  searchParams: Promise<{ q?: string | string[] }>;
};

export const metadata: Metadata = { title: "Device identification & repair" };

export default async function DevicePage({ params, searchParams }: Props) {
  const [{ deviceId }, { q }] = await Promise.all([params, searchParams]);
  const query = typeof q === "string" ? q.trim().slice(0, 80) : "";
  const catalogueHref = query ? "/devices?" + new URLSearchParams({ q: query }) : "/devices";
  if (!/^[a-z0-9-]+$/.test(deviceId)) notFound();
  const result = await getDevice(deviceId);
  if (result.status === "missing") notFound();

  if (result.status !== "ready") {
    return (
      <section className="container public-page">
        <h1>Device details unavailable</h1>
        <p className="lede" role="alert">
          PartLoop couldn’t reach the catalogue. Return to the directory and try again.
        </p>
        <Link className="text-link" href={catalogueHref}>
          Back to supported devices <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </section>
    );
  }

  const device = result.data;

  return (
    <section className="container public-page">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <Link href={catalogueHref}>{query ? "Search results" : "Supported devices"}</Link>
        <span aria-current="page">{device.model}</span>
      </nav>

      <div className="device-overview">
        <DeviceGallery device={device} />
        <div className="device-summary-panel">
          <div className="device-manufacturer">
            <span>{device.manufacturer} · 14-inch Laptop</span>
            <span className="status-pill is-verified">
              <CheckCircle2 size={12} aria-hidden="true" /> Catalogue verified
            </span>
          </div>
          <h1>{device.model}</h1>
          <p className="device-summary-copy">{device.summary}</p>

          <p className="identification">
            <strong>Identify your laptop</strong> Match the machine type on the bottom cover label to{" "}
            {device.variants.join(" or ")}.
          </p>

          <table className="device-meta-table">
            <tbody>
              <tr>
                <th scope="row">Machine types</th>
                <td>{device.variants.join(", ")}</td>
              </tr>
              <tr>
                <th scope="row">Documented subsystems</th>
                <td>{device.components.length} hardware groups</td>
              </tr>
              <tr>
                <th scope="row">Documentation verified</th>
                <td>
                  <time dateTime={device.verified_on}>{device.verified_on}</time>
                </td>
              </tr>
            </tbody>
          </table>

          <div className="component-view-controls">
            <Link className="button action-green" href={assessmentHref(device.id)}>
              Start diagnosis <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link className="button secondary" href="/recovery/explorer">
              Open in Recovery Lab
            </Link>
          </div>
        </div>
      </div>

      <DeviceDetailTabs device={device} />
    </section>
  );
}

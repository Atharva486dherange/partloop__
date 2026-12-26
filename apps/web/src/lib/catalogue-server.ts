import type { Device, DeviceSummary } from "./secondlife";

type CatalogueResult<T> = { status: "ready"; data: T } | { status: "missing" | "unavailable" };

async function read<T>(path: string): Promise<CatalogueResult<T>> {
  try {
    const base = process.env.PARTLOOP_API_URL ?? "http://127.0.0.1:8000";
    const response = await fetch(`${base.replace(/\/$/, "")}/v1/${path}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(3500),
    });
    if (response.status === 404) return { status: "missing" };
    if (!response.ok) return { status: "unavailable" };
    return { status: "ready", data: await response.json() as T };
  } catch {
    return { status: "unavailable" };
  }
}

export function searchDevices(query: string) {
  return read<DeviceSummary[]>("devices?q=" + encodeURIComponent(query));
}

export function getDevice(deviceId: string) {
  return read<Device>("devices/" + encodeURIComponent(deviceId));
}
import type { DeviceSummary } from "./secondlife";

export function deviceVisual(device: Pick<DeviceSummary, "id" | "illustration">) {
  return device.id === "thinkpad-t480" ? "/hardware/thinkpad-t480.png" : device.illustration;
}

export function assessmentHref(deviceId: string, symptom?: string) {
  const params = new URLSearchParams({ device: deviceId });
  if (symptom) params.set("symptom", symptom);
  return "/secondlife/assessment?" + params.toString();
}
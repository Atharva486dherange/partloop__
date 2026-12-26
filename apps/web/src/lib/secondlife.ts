export type Source = { title: string; url: string };
export type DeviceSummary = {
  id: string; manufacturer: string; model: string; variants: string[]; illustration: string;
  verification: "VERIFIED"; verified_on: string; summary: string;
};
export type Part = {
  id: string; name: string; interface_form: string; specification: string; constraint: string;
  source_ids: string[]; part_number: string | null; reference_frus: string[]; verification: "VERIFIED"; compatibility: "UNKNOWN";
};
export type Device = DeviceSummary & { sources: Record<string, Source>; components: Part[] };
export type TestedCondition = "WORKING" | "DEGRADED" | "FAILED";
export type Condition = TestedCondition | "UNTESTED" | "UNKNOWN";
export type PartTest = { condition: TestedCondition; evidence: string };
export type Estimate = {
  currency: string; repair_minor: number; replacement_minor: number; additional_months: number;
};
export type Answers = {
  device_id: string; variant: string | null; symptoms: string[]; safety_checked: boolean;
  hazards: string[]; observations: string[]; tests: Record<string, PartTest>;
  economics: Estimate | null; goal: "repair" | "recover" | "recycle";
};
export type Safety = { status: "CLEAR" | "PENDING" | "BLOCKED"; message: string; sources: string[] };
export type Finding = {
  component_id: string; condition: Condition; suspected: boolean; user_reported_evidence: string | null;
};
type Economics = Estimate & {
  upfront_savings_minor: number; repair_minor_per_month: number; repair_max_percent: number;
  repair_within_threshold: boolean;
};
export type Result = {
  action: keyof typeof actionLabels; explanation: string; safety: Safety; findings: Finding[];
  economics: Economics | null;
};
export type Assessment = { id: string; answers: Answers; result: Result | null; donor_registered: boolean };
export type Donor = {
  assessment_id: string; device: DeviceSummary; variant: string | null; registered_at: string;
  components: (Pick<Part, "id" | "name" | "part_number" | "verification" | "compatibility"> & {
    condition: Condition; user_reported_evidence: string | null;
  })[];
};

export const actionLabels = {
  repair: "Consider repair",
  replacement: "Consider replacement",
  professional_inspection: "Seek professional inspection",
  component_recovery: "Assess for component recovery",
  responsible_recycling: "Use a responsible electronics recycler",
};
export const symptomOptions = [
  ["charging", "Charging problems"], ["display", "Display issues"],
  ["performance", "Slow performance"], ["overheating", "Overheating"],
  ["storage", "Storage problems"], ["keyboard", "Keyboard issues"],
  ["wireless", "Wireless issues"], ["none", "No symptoms observed"],
] as const;
export const hazardOptions = [
  ["swelling", "A swollen battery or bulging case"], ["smoke", "Smoke, sparks or fire"],
  ["burning", "A burning smell"], ["liquid", "Liquid damage"],
  ["electrical", "Exposed or damaged electrical parts"],
] as const;
export const observationOptions = [
  ["battery_runtime", "Is runtime much shorter than usual when unplugged?"],
  ["charger_disconnects", "Has the charging indicator cut in and out during normal use?"],
  ["external_display_works", "Have you observed an external display working while the built-in screen stayed blank?"],
  ["fan_noise", "Have you noticed unusual fan noise when the laptop gets warm?"],
  ["drive_missing", "Has a built-in diagnostic reported that the drive is missing?"],
  ["memory_error", "Has a memory diagnostic reported an error?"],
  ["keyboard_keys", "Do specific keys consistently fail to register?"],
  ["wifi_missing", "Has Wi-Fi disappeared from system settings?"],
] as const;
export const initialAnswers: Answers = {
  device_id: "", variant: null, symptoms: [], safety_checked: false,
  hazards: [], observations: [], tests: {}, economics: null, goal: "repair",
};

export async function partloopFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch("/api/partloop/" + path, { cache: "no-store", ...options });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.message ?? "PartLoop could not complete this request.");
  }
  return response.json();
}

export function saveJson<T>(path: string, body: unknown, method = "POST"): Promise<T> {
  return partloopFetch<T>(path, {
    method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
}

export function currencyLabel(minor: number, currency: string) {
  return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(minor / 100);
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "PartLoop could not complete this request.";
}

import { partloopFetch, saveJson } from "./secondlife";

export const categories = {
  battery: "Battery", ram: "Memory", storage: "Storage", display: "Display",
  keyboard: "Keyboard", fan: "Cooling fan", motherboard: "System board", wireless: "Wireless",
} as const;
export type Category = keyof typeof categories;
export type Scenario = "live" | "demo";
export type Role = "DONOR" | "RECIPIENT" | "HOLD";
export type PartDraft = {
  id?: string; category: Category; fru: string; profile: "unspecified" | "de-backlit" | "internal" | "external";
  identity_evidence: string; condition: "WORKING" | "DEGRADED" | "FAILED" | "MISSING" | "UNTESTED" | "UNKNOWN";
  test_status: "INDEPENDENT" | "SELF_REPORTED" | "UNTESTED"; test_evidence: string;
  required: boolean; cost_minor: number;
};
export type Passport = PartDraft & {
  id: string; source_id: string; asset_id: string; active: boolean; interface_form: string;
  constraint: string; sources: string[]; history: { plan_id: string; from: string; to: string; confirmed_at: string }[];
};
export type AssetDraft = {
  tag: string; variant: "20L5" | "20L6" | "unknown"; configuration: string; role: Role;
  safety: "CLEAR" | "UNSAFE" | "UNKNOWN"; working: boolean; parts: PartDraft[];
};
export type Asset = Omit<AssetDraft, "parts"> & { id: string; scenario: Scenario; origin: string | null; parts: Passport[] };
export type Match = {
  source_id: string; slot_id: string; donor_id: string; recipient_id: string; category: Category;
  cost_minor: number; damages_donor: boolean; eligible: boolean;
  status: "VERIFIED" | "INCOMPATIBLE" | "UNKNOWN"; reason: string; sources: string[]; reviewed_on: string;
};
export type Graph = { assets: Asset[]; edges: Match[] };
export type Outcome = {
  transfers: Match[]; restored: number; cost_minor: number; remaining_reusable: number; reused: number;
  eligible: number; unresolved: number; assets: { id: string; tag: string; before: string; after: string }[];
};
export type RecoveryPlan = {
  id: string; scenario: Scenario; created_at: string; completed_at: string | null; budget_minor: number;
  currency: string; inventory: Asset[]; baseline: Outcome; optimized: Outcome;
  solver: { status: "FEASIBLE" | "OPTIMAL"; stages_optimal: number; upper_bound: number };
  compatibility_summary?: { verified: number; unknown: number; incompatible: number; eligible: number };
};
export type PlanSummary = Pick<RecoveryPlan, "id" | "created_at" | "completed_at"> & { restored: number };

export function readRecovery<T>(path: string, signal?: AbortSignal) {
  return partloopFetch<T>("recovery/" + path, { signal });
}
export function writeRecovery<T>(path: string, values: unknown, method = "POST") {
  return saveJson<T>("recovery/" + path, values, method);
}

export function draftFor(asset: Asset): AssetDraft {
  const { tag, variant, configuration, role, safety, working, parts } = asset;
  return { tag, variant, configuration, role, safety, working, parts: parts.map((part) => ({
    id: part.id, category: part.category, fru: part.fru, profile: part.profile, identity_evidence: part.identity_evidence,
    condition: part.condition, test_status: part.test_status, test_evidence: part.test_evidence,
    required: part.required, cost_minor: part.cost_minor,
  })) };
}
export const blankAsset: AssetDraft = {
  tag: "", variant: "unknown", configuration: "", role: "RECIPIENT", safety: "UNKNOWN", working: false, parts: [],
};
export function blankPart(category: Category): PartDraft {
  return {
    category, fru: "", profile: "unspecified", identity_evidence: "", condition: "UNKNOWN",
    test_status: "UNTESTED", test_evidence: "", required: true, cost_minor: 0,
  };
}
export function budgetMinor(text: string) {
  if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(text)) return NaN;
  const [whole, fraction = ""] = text.split(".");
  const minor = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return minor <= 100_000_000 ? minor : NaN;
}
export function sourceTitle(url: string) {
  if (url.includes("psref.lenovo")) return "Lenovo platform specifications";
  if (url.includes("support.lenovo")) return "Lenovo service documentation";
  if (url.includes("download.lenovo")) return "Lenovo Hardware Maintenance Manual";
  if (url.includes("ifixit.com")) return "iFixit part or service reference";
  return "Component reference";
}

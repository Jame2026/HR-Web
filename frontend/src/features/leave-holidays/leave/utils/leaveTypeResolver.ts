/**
 * Leave types as data, replacing the per-type `switch` used for colours.
 *
 * `leave_requests.leave_type` holds a slug (`annual`), a name, or a code — three
 * shapes written by different code paths — so a request can only be coloured by
 * resolving it against the live `leave_types` table. A type created later therefore
 * renders correctly with no code change.
 */
import { api } from "@/shared/lib/apiClient";
import { DEFAULT_LEAVE_COLOR, safeLeaveColor } from "./leaveTypeStyle";
import { extractKhmerName, stripKhmerParenthetical } from "./leaveDisplayUtils";
import { getLeaveTypeSlug } from "../services/leaveSettingsService";

export interface LeaveTypeOption {
  id: string;
  code: string;
  name: string;
  color: string;
  isUnpaid?: boolean;
}

export interface ResolvedLeaveType {
  code: string;
  name: string;
  /** Khmer label shown under the English name; empty when the type has none. */
  khmerName: string;
  color: string;
  known: boolean;
}

/** Fallback Khmer labels for the seeded types when the stored name has none. */
const KHMER_BY_SLUG: Record<string, string> = {
  annual: "ការឈប់សម្រាកប្រចាំឆ្នាំ",
  sick: "ការឈប់សម្រាកដោយជំងឺ",
  unpaid: "ការឈប់សម្រាកគ្មានប្រាក់ឈ្នួល",
  compensatory: "ផ្ទេរថ្ងៃបុណ្យ/ឈប់សម្រាក",
  maternity: "ការឈប់សម្រាកលំហែមាតុភាព",
  special: "ការឈប់សម្រាកពិសេសច្បាប់ការងារ",
};

function resolveKhmerName(name: string, code: string): string {
  return extractKhmerName(name)
    || KHMER_BY_SLUG[getLeaveTypeSlug(code)]
    || KHMER_BY_SLUG[getLeaveTypeSlug(name)]
    || "";
}

let cache: LeaveTypeOption[] | null = null;
let inflight: Promise<LeaveTypeOption[]> | null = null;
let cachedAt = 0;
const TTL_MS = 120_000;

/** Seeds matching the migration, so the first paint is not all one colour. */
const SEED: Record<string, LeaveTypeOption> = {
  AL: { id: "seed-al", code: "AL", name: "Annual Leave", color: "#10B981" },
  SL: { id: "seed-sl", code: "SL", name: "Sick Leave", color: "#F43F5E" },
  UL: { id: "seed-ul", code: "UL", name: "Unpaid Leave", color: "#64748B" },
  CL: { id: "seed-cl", code: "CL", name: "Compensatory Leave", color: "#14B8A6" },
  ML: { id: "seed-ml", code: "ML", name: "Maternity Leave", color: "#EC4899" },
  SP: { id: "seed-sp", code: "SP", name: "Special Leave", color: "#F59E0B" },
};

export function seedLeaveTypes(): LeaveTypeOption[] {
  return Object.values(SEED);
}

/**
 * Cached for two minutes; `force` is used after the type admin saves, so a new
 * colour appears in records and attendance immediately.
 */
export async function fetchLeaveTypeOptions(force = false): Promise<LeaveTypeOption[]> {
  if (!force && cache && Date.now() - cachedAt < TTL_MS) return cache;
  if (inflight !== null) return inflight;

  inflight = (async () => {
    try {
      const data = await api.get<LeaveTypeOption[]>("/attendance/leave-type-options");
      if (Array.isArray(data) && data.length) {
        cache = data.map((type) => ({ ...type, color: safeLeaveColor(type.color) }));
        cachedAt = Date.now();
        return cache;
      }
    } catch {
      // The endpoint needs an authenticated attendance scope; the seed list covers it.
    }
    cache = cache ?? seedLeaveTypes();
    cachedAt = Date.now();
    return cache;
  })().finally(() => { inflight = null; });

  return inflight;
}

export function invalidateLeaveTypeOptions() {
  cache = null;
  cachedAt = 0;
}

function indexOf(types: LeaveTypeOption[]): Map<string, LeaveTypeOption> {
  const index = new Map<string, LeaveTypeOption>();
  const add = (key: string, type: LeaveTypeOption) => {
    const normalized = key.trim().toLowerCase();
    if (normalized && !index.has(normalized)) index.set(normalized, type);
  };
  for (const type of types) {
    add(type.id, type);
    add(type.code, type);
    add(getLeaveTypeSlug(type.code), type);
    add(getLeaveTypeSlug(type.name), type);
    add(type.name, type);
  }
  return index;
}

/**
 * An unknown value still renders: it gets a label from the string itself and the
 * default colour, so a legacy slug never blanks out a row.
 */
export function resolveLeaveType(
  value: string | null | undefined,
  types: LeaveTypeOption[] = cache ?? seedLeaveTypes(),
): ResolvedLeaveType {
  const raw = (value ?? "").trim();
  if (!raw) return { code: "LV", name: "Leave", khmerName: "", color: DEFAULT_LEAVE_COLOR, known: false };

  const index = indexOf(types);
  const match = index.get(raw.toLowerCase())
    ?? index.get(getLeaveTypeSlug(raw))
    ?? index.get(stripKhmerParenthetical(raw).trim().toLowerCase());

  if (match) {
    const name = stripKhmerParenthetical(match.name);
    return {
      code: match.code,
      name,
      khmerName: resolveKhmerName(match.name, match.code),
      color: safeLeaveColor(match.color),
      known: true,
    };
  }
  return {
    code: raw.replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase() || "LV",
    name: stripKhmerParenthetical(raw),
    khmerName: resolveKhmerName(raw, raw),
    color: DEFAULT_LEAVE_COLOR,
    known: false,
  };
}

export function leaveTypeFilterOptions(requests: Array<{ leave_type: string }>, types: LeaveTypeOption[]) {
  const seen = new Set<string>();
  const options: Array<{ value: string; label: string; color: string }> = [];
  for (const request of requests) {
    const raw = request.leave_type;
    if (!raw || seen.has(raw)) continue;
    seen.add(raw);
    const resolved = resolveLeaveType(raw, types);
    options.push({ value: raw, label: resolved.name, color: resolved.color });
  }
  return options.sort((a, b) => a.label.localeCompare(b.label));
}

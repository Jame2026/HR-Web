import { api } from "@/shared/lib/apiClient";

export interface CurrentUserEmployee {
  id: string;
  first_name: string | null;
  last_name: string | null;
  display_name: string | null;
  full_name: string | null;
  gender: string | null;
  role: string | null;
  position: string | null;
  department: string | null;
  division: string | null;
  site: string | null;
  bu_full_name: string | null;
  code_bu: string | null;
  join_date: string | null;
  start_date: string | null;
  contract_type: string | null;
  contract_effective_date: string | null;
  nationality: string | null;
  annual_leave_days: number | null;
  avatar_url: string | null;
  status: string | null;
  deleted_at: string | null;
  branch_id: string | null;
  default_work_location_id: string | null;
  email: string | null;
  reports_to: string | null;
  line_manager: string | null;
  head_of_department: string | null;
  head_of_department_id: string | null;
  leave_approval_condition?: string | null;
  employee_code: string | null;
  phone: string | null;
  biometric_user_id: string | null;
  branches: {
    id: string;
    name: string;
    latitude?: number | null;
    longitude?: number | null;
    geofence_radius_m?: number | null;
    work_start_time?: string | null;
    work_end_time?: string | null;
    status?: string | null;
    deleted_at?: string | null;
  } | null;
  work_locations: {
    id: string;
    name: string;
    description?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    geofence_radius_m?: number | null;
    work_start_time?: string | null;
    work_end_time?: string | null;
    break_start_time?: string | null;
    break_end_time?: string | null;
    is_four_punch_enabled?: boolean | null;
  } | null;
}

// Employee records are intentionally kept only in memory. Persisting this
// object in browser storage made a deployed frontend appear to have employee
// data even while its backend API was unavailable.
let cachedEmployee: CurrentUserEmployee | null = null;
let cachedEmail: string | null = null;
let cachedTimestamp = 0;
let inflightPromise: Promise<CurrentUserEmployee | null> | null = null;

const listeners = new Set<() => void>();

export function subscribeCurrentUserEmployee(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function invalidateCurrentUserEmployeeCache() {
  cachedEmployee = null;
  cachedEmail = null;
  cachedTimestamp = 0;
  inflightPromise = null;
  listeners.forEach((l) => l());
}

/**
 * Synchronous accessor for the in-memory employee cache.
 */
export function getSynchronousCurrentUserEmployee(email?: string | null): CurrentUserEmployee | null {
  if (email) {
    const cleanEmail = email.trim().toLowerCase();
    if (cachedEmail === cleanEmail && cachedEmployee) {
      return cachedEmployee;
    }
    return null;
  }
  return cachedEmployee;
}

export async function getCurrentUserEmployee(email?: string | null, force = false): Promise<CurrentUserEmployee | null> {
  if (!email) return null;
  const cleanEmail = email.trim().toLowerCase();

  // Return cached result if valid for 3 minutes (even if null, to avoid query thrashing)
  if (!force && cachedEmail === cleanEmail && Date.now() - cachedTimestamp < 180000) {
    return cachedEmployee;
  }

  if (inflightPromise) return inflightPromise;

  inflightPromise = (async () => {
    try {
      const data = await api.get<CurrentUserEmployee | null>("/employees/me");

      cachedEmail = cleanEmail;
      cachedTimestamp = Date.now();

      if (data) {
        cachedEmployee = {
          ...data,
          branches: Array.isArray(data.branches) ? data.branches[0] || null : data.branches || null,
          work_locations: Array.isArray(data.work_locations) ? data.work_locations[0] || null : data.work_locations || null,
        } as CurrentUserEmployee;
      } else {
        cachedEmployee = null;
      }

      return cachedEmployee;
    } catch (err) {
      console.error("Error in getCurrentUserEmployee:", err);
      return cachedEmail === cleanEmail ? cachedEmployee : null;
    } finally {
      inflightPromise = null;
    }
  })();

  return inflightPromise;
}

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

const SESSION_STORAGE_KEY = "hrm_current_user_employee_v1";

function loadFromSession(): { employee: CurrentUserEmployee | null; email: string | null; timestamp: number } {
  try {
    if (typeof window === "undefined" || !window.sessionStorage) {
      return { employee: null, email: null, timestamp: 0 };
    }
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return { employee: null, email: null, timestamp: 0 };
    const parsed = JSON.parse(raw);
    return {
      employee: parsed.employee || null,
      email: parsed.email || null,
      timestamp: parsed.timestamp || 0,
    };
  } catch {
    return { employee: null, email: null, timestamp: 0 };
  }
}

function saveToSession(employee: CurrentUserEmployee | null, email: string | null, timestamp: number) {
  try {
    if (typeof window === "undefined" || !window.sessionStorage) return;
    if (!employee || !email) {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ employee, email, timestamp }));
    }
  } catch {
    // ignore quota or storage errors
  }
}

const initialSession = loadFromSession();
let cachedEmployee: CurrentUserEmployee | null = initialSession.employee;
let cachedEmail: string | null = initialSession.email;
let cachedTimestamp = initialSession.timestamp;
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
  saveToSession(null, null, 0);
  listeners.forEach((l) => l());
}

/**
 * Synchronous accessor for the currently cached employee (e.g. from session storage).
 * Allows instant initial render on page reload without waiting for the network roundtrip.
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
        saveToSession(cachedEmployee, cachedEmail, cachedTimestamp);
      } else {
        cachedEmployee = null;
        saveToSession(null, cachedEmail, cachedTimestamp);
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

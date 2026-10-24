import { supabase } from "@/lib/supabase";
import { applyUserEmployeeFilter, isPhoneSyntheticEmail } from "@/lib/phoneUtils";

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

const COMPREHENSIVE_SELECT = `
  id, first_name, last_name, display_name, full_name, gender, role, position, department, division, site,
  bu_full_name, code_bu, join_date, start_date, contract_type, contract_effective_date, nationality,
  annual_leave_days, avatar_url, status, deleted_at, branch_id, default_work_location_id, email, phone,
  payroll_structure, apply_day_in_month, apply_working_hours_per_day, hiring_info, working_hour,
  reports_to, line_manager, head_of_department, head_of_department_id, leave_approval_condition, employee_code, biometric_user_id,
  branches(id, name, latitude, longitude, geofence_radius_m, work_start_time, work_end_time, status, deleted_at),
  work_locations:default_work_location_id(id, name, description, latitude, longitude, geofence_radius_m, work_start_time, work_end_time, break_start_time, break_end_time, is_four_punch_enabled)
`;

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
      const empQuery = applyUserEmployeeFilter(
        supabase.from("employees").select(COMPREHENSIVE_SELECT),
        email
      );
      const { data: rows, error } = await empQuery.is("deleted_at", null).limit(5);
      if (error) {
        console.error("Failed to fetch current user employee:", error);
        return cachedEmployee;
      }

      let data: any = null;
      if (rows && rows.length > 0) {
        if (isPhoneSyntheticEmail(email)) {
          data = rows.find((r: any) => !r.email || isPhoneSyntheticEmail(r.email)) || rows[0];
        } else {
          data = rows.find((r: any) => r.email?.toLowerCase() === cleanEmail) || rows[0];
        }
      }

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
      return cachedEmployee;
    } finally {
      inflightPromise = null;
    }
  })();

  return inflightPromise;
}

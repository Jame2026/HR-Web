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
  employee_code: string | null;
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
  annual_leave_days, avatar_url, status, deleted_at, branch_id, default_work_location_id, email,
  reports_to, line_manager, head_of_department, head_of_department_id, employee_code, biometric_user_id,
  branches(id, name, latitude, longitude, geofence_radius_m, work_start_time, work_end_time, status, deleted_at),
  work_locations:default_work_location_id(id, name, description, latitude, longitude, geofence_radius_m, work_start_time, work_end_time, break_start_time, break_end_time, is_four_punch_enabled)
`;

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

export async function getCurrentUserEmployee(email?: string | null, force = false): Promise<CurrentUserEmployee | null> {
  if (!email) return null;
  const cleanEmail = email.trim().toLowerCase();

  // Return cached result if valid for 3 minutes
  if (!force && cachedEmail === cleanEmail && cachedEmployee && Date.now() - cachedTimestamp < 180000) {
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

      if (data) {
        cachedEmployee = {
          ...data,
          branches: Array.isArray(data.branches) ? data.branches[0] || null : data.branches || null,
          work_locations: Array.isArray(data.work_locations) ? data.work_locations[0] || null : data.work_locations || null,
        } as CurrentUserEmployee;
        cachedEmail = cleanEmail;
        cachedTimestamp = Date.now();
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

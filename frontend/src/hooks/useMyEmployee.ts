import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/features/auth";
import {
  getCurrentUserEmployee,
  invalidateCurrentUserEmployeeCache,
  getSynchronousCurrentUserEmployee,
  type CurrentUserEmployee,
} from "@/services/currentUserEmployee";

export interface MyEmployee {
  id: string;
  first_name: string;
  last_name: string;
  display_name?: string | null;
  full_name?: string | null;
  email?: string | null;
  employee_code?: string | null;
  role: string | null;
  department: string | null;
  avatar_url: string | null;
  contract_type?: string | null;
  position?: string | null;
  division?: string | null;
  site?: string | null;
  bu_full_name?: string | null;
  code_bu?: string | null;
  employee_level?: string | null;
  employment_type?: string | null;
  hiring_status?: string | null;
  status?: string | null;
  line_manager?: string | null;
  head_of_department?: string | null;
  biometric_user_id?: string | null;
  branches?: { id: string; name: string } | null;
  start_date?: string | null;
  join_date?: string | null;
  contract_effective_date?: string | null;
}

interface UseMyEmployeeReturn {
  employee: MyEmployee | null;
  loading: boolean;
}

let cachedEmployee: MyEmployee | null = null;
let cachedEmail: string | null = null;
let pendingEmployeePromise: Promise<MyEmployee | null> | null = null;
let hasResolvedEmployee = false;

type Listener = () => void;
const listeners = new Set<Listener>();

function toMyEmployee(data: CurrentUserEmployee): MyEmployee {
  return {
    id: data.id,
    first_name: data.first_name || "",
    last_name: data.last_name || "",
    display_name: data.display_name,
    full_name: data.full_name,
    email: data.email,
    employee_code: data.employee_code,
    role: data.role,
    department: data.department,
    avatar_url: data.avatar_url,
    contract_type: data.contract_type,
    position: data.position,
    division: data.division,
    site: data.site,
    bu_full_name: data.bu_full_name,
    code_bu: data.code_bu,
    employee_level: data.employee_level,
    employment_type: data.employment_type,
    hiring_status: data.hiring_status,
    status: data.status,
    line_manager: data.line_manager,
    head_of_department: data.head_of_department,
    biometric_user_id: data.biometric_user_id,
    branches: data.branches ? { id: data.branches.id, name: data.branches.name } : null,
    start_date: data.start_date,
    join_date: data.join_date,
    contract_effective_date: data.contract_effective_date,
  };
}

async function fetchEmployeeRecord(email: string): Promise<MyEmployee | null> {
  const data = await getCurrentUserEmployee(email);
  return data ? toMyEmployee(data) : null;
}

export function useMyEmployee(): UseMyEmployeeReturn {
  const { user, loading: authLoading } = useAuth();
  const currentEmail = user?.email?.toLowerCase() || null;

  const [employee, setEmployee] = useState<MyEmployee | null>(() => {
    if (!currentEmail) return null;
    if (cachedEmail === currentEmail && hasResolvedEmployee) return cachedEmployee;
    const sync = getSynchronousCurrentUserEmployee(currentEmail);
    if (sync) {
      cachedEmployee = toMyEmployee(sync);
      cachedEmail = currentEmail;
      hasResolvedEmployee = true;
      return cachedEmployee;
    }
    return null;
  });

  const [loading, setLoading] = useState(() => !(currentEmail && cachedEmail === currentEmail && hasResolvedEmployee));

  const fetchEmployee = useCallback(async (email: string) => {
    setLoading(true);
    if (!pendingEmployeePromise) {
      pendingEmployeePromise = fetchEmployeeRecord(email).finally(() => {
        pendingEmployeePromise = null;
      });
    }
    const emp = await pendingEmployeePromise;
    cachedEmployee = emp;
    cachedEmail = email;
    hasResolvedEmployee = true;
    setEmployee(emp);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (authLoading) return;
    const email = user?.email?.toLowerCase() || null;

    if (!email) {
      setEmployee(null);
      setLoading(false);
      cachedEmployee = null;
      cachedEmail = null;
      hasResolvedEmployee = false;
      return;
    }

    if (cachedEmail === email && hasResolvedEmployee) {
      setEmployee(cachedEmployee);
      setLoading(false);
      return;
    }

    void fetchEmployee(email);
  }, [user?.email, authLoading, fetchEmployee]);

  useEffect(() => {
    const email = user?.email?.toLowerCase();
    if (!email) return;
    const listener = () => {
      void fetchEmployee(email);
    };
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, [user?.email, fetchEmployee]);

  return { employee, loading };
}

export function invalidateMyEmployeeCache() {
  invalidateCurrentUserEmployeeCache();
  cachedEmployee = null;
  cachedEmail = null;
  hasResolvedEmployee = false;
  pendingEmployeePromise = null;
  listeners.forEach((l) => {
    try {
      l();
    } catch {
      // ignore listener errors
    }
  });
}

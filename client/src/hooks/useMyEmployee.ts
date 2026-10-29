import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { applyUserEmployeeFilter, isPhoneSyntheticEmail } from "@/lib/phoneUtils";

export interface MyEmployee {
  id: string;
  first_name: string;
  last_name: string;
  display_name?: string | null;
  full_name?: string | null;
  email?: string | null;
  role: string | null;
  department: string | null;
  avatar_url: string | null;
  contract_type?: string | null;
  start_date?: string | null;
  join_date?: string | null;
  contract_effective_date?: string | null;
}

interface UseMyEmployeeReturn {
  employee: MyEmployee | null;
  loading: boolean;
}

// Module-level cache mirrors usePermissions' pattern: every layout component
// (TopBar, Sidebar, ...) that mounts in the same session reuses one fetch
// instead of each re-querying the employees table for the signed-in user.
let cachedEmployee: MyEmployee | null = null;
let cachedEmail: string | null = null;
let pendingEmployeePromise: Promise<MyEmployee | null> | null = null;
let hasResolvedEmployee = false;

// Every mounted useMyEmployee() instance (TopBar, Sidebar, ...) registers a
// refetch callback here. invalidateMyEmployeeCache() calls them all, so a
// name/avatar edit on the Profile page shows up in the nav immediately
// instead of only after the next mount/reload.
type Listener = () => void;
const listeners = new Set<Listener>();

import { getCurrentUserEmployee, invalidateCurrentUserEmployeeCache, getSynchronousCurrentUserEmployee } from "@/services/currentUserEmployee";

async function fetchEmployeeRecord(email: string): Promise<MyEmployee | null> {
  const data = await getCurrentUserEmployee(email);
  if (!data) return null;
  return {
    id: data.id,
    first_name: data.first_name || "",
    last_name: data.last_name || "",
    display_name: data.display_name,
    full_name: data.full_name,
    email: data.email,
    role: data.role,
    department: data.department,
    avatar_url: data.avatar_url,
    contract_type: data.contract_type,
    start_date: data.start_date,
    join_date: data.join_date,
    contract_effective_date: data.contract_effective_date,
  };
}

/**
 * Resolves the signed-in user's own employee record (real name, role,
 * department, avatar) by matching auth email against employees.email.
 * Layout chrome (TopBar, Sidebar) should use this instead of trusting
 * Supabase Auth's user_metadata, which can drift (e.g. a stale display_name or avatar_url
 * set at invite time).
 */
export function useMyEmployee(): UseMyEmployeeReturn {
  const { user, loading: authLoading } = useAuth();
  const currentEmail = user?.email?.toLowerCase() || null;

  const [employee, setEmployee] = useState<MyEmployee | null>(() => {
    if (!currentEmail) return null;
    if (cachedEmail === currentEmail && hasResolvedEmployee) return cachedEmployee;
    const sync = getSynchronousCurrentUserEmployee(currentEmail);
    if (sync) {
      cachedEmployee = {
        id: sync.id,
        first_name: sync.first_name || "",
        last_name: sync.last_name || "",
        display_name: sync.display_name,
        full_name: sync.full_name,
        email: sync.email,
        role: sync.role,
        department: sync.department,
        avatar_url: sync.avatar_url,
        contract_type: sync.contract_type,
        start_date: sync.start_date,
        join_date: sync.join_date,
        contract_effective_date: sync.contract_effective_date,
      };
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

    fetchEmployee(email);
  }, [user?.email, authLoading, fetchEmployee]);

  // Re-run the fetch whenever another part of the app (e.g. the Profile
  // page after a save) invalidates the shared cache.
  useEffect(() => {
    const email = user?.email?.toLowerCase();
    if (!email) return;
    const listener = () => fetchEmployee(email);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, [user?.email, fetchEmployee]);

  return { employee, loading };
}

// Clears the cache and immediately refetches in every mounted consumer —
// call after the signed-in employee edits their own name/avatar/etc so the
// nav and any other live useMyEmployee() consumer update without a reload.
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

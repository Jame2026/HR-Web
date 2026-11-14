import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback, useEffect } from "react";
import { toast } from "@/components/Toast";
import { useBranchScope } from "@/context/BranchContext";
import type { NssfEmployee } from "../types";
import { asResult } from "@/shared/api/recordLookups";
import { api } from "@/shared/lib/apiClient";
import { updateEmployee } from "@/features/employees-hr";

export function useNssf() {
  const { targetBranch, isPartnerBranchBlocked } = useBranchScope();

  const [employees, setEmployees] = useState<NssfEmployee[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "registered" | "unregistered">("all");
  const [importModal, setImportModal] = useState(false);
  const [migrationNeeded, setMigrationNeeded] = useState(false);

  const loadData = useCallback(async () => {
    if (isPartnerBranchBlocked || !targetBranch) {
      setEmployees([]);
      setLoading(false);
      return;
    }
    setLoading(true);

    // Try with full NSSF columns first
    const { data, error } = await asResult(api.get<any[]>(`/employees/directory?branchId=${encodeURIComponent(targetBranch)}`));

    if (error) {
      // Migration not run — fall back to base columns only
      setMigrationNeeded(true);
      console.warn("NSSF columns not found — run the migration:", error.message);

      const { data: fallback } = await asResult(api.get<any[]>(`/employees/directory?branchId=${encodeURIComponent(targetBranch)}`));

      const mapped: NssfEmployee[] = (fallback || []).map((e: any) => ({
        ...e,
        nssf_number: null, kh_name: null, nationality: null,
        gender: null, date_of_birth: null, basic_salary: null, branch: null,
      }));
      setEmployees(mapped);
      setLoading(false);
      return;
    }

    setMigrationNeeded(false);
    const mapped: NssfEmployee[] = (data || []).map((e: any) => ({
      id: e.id,
      first_name: e.first_name,
      last_name: e.last_name,
      status: e.status,
      department: e.department,
      role: e.role,
      avatar_url: e.avatar_url,
      branch_id: e.branch_id,
      join_date: e.join_date,
      nssf_number: e.nssf_number ?? null,
      kh_name: e.kh_name ?? null,
      nationality: e.nationality ?? null,
      gender: e.gender ?? null,
      date_of_birth: e.date_of_birth ?? null,
      basic_salary: e.basic_salary ?? null,
      branch: null,
    }));
    setEmployees(mapped);
    setLoading(false);
  }, [isPartnerBranchBlocked, targetBranch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Save updated NSSF fields for a single employee
  const saveEmployee = useCallback(
    async (
      id: string,
      updates: Partial<Pick<NssfEmployee, "nssf_number" | "kh_name" | "nationality" | "gender" | "date_of_birth" | "basic_salary">>
    ) => {
      if (migrationNeeded) {
        toast(appUiText("Migration Required"), appUiText("Please run the NSSF migration against the application PostgreSQL database first."), "error");
        return false;
      }
      setSaving(true);
      const { error } = await updateEmployee(id, updates);
      setSaving(false);
      if (error) {
        toast(appUiText("Save Failed"), error.message || appUiText("Could not update NSSF data."), "error");
        return false;
      }
      toast(appUiText("Saved"), appUiText("NSSF data updated successfully."), "success");
      await loadData();
      return true;
    },
    [loadData, migrationNeeded]
  );


  // Bulk upsert from import
  const bulkImport = useCallback(
    async (rows: Partial<NssfEmployee>[]) => {
      setSaving(true);
      // Update employees by id or nssf_number
      const updates = rows.map(async (row) => {
        if (!row.id) return;
        return updateEmployee(row.id, {
            nssf_number: row.nssf_number,
            kh_name: row.kh_name,
            nationality: row.nationality,
            gender: row.gender,
            date_of_birth: row.date_of_birth,
            basic_salary: row.basic_salary,
          });
      });
      await Promise.all(updates);
      await loadData();
      setSaving(false);
    },
    [loadData]
  );

  // Filtered employees
  const filtered = employees.filter((e) => {
    const q = searchQuery.toLowerCase();
    const matchSearch =
      !q ||
      e.id.toLowerCase().includes(q) ||
      `${e.last_name} ${e.first_name}`.toLowerCase().includes(q) ||
      (e.kh_name || "").toLowerCase().includes(q) ||
      (e.nssf_number || "").toLowerCase().includes(q);

    const matchStatus =
      statusFilter === "all" ||
      (statusFilter === "registered" && !!e.nssf_number) ||
      (statusFilter === "unregistered" && !e.nssf_number);

    return matchSearch && matchStatus;
  });

  const registeredCount = employees.filter((e) => !!e.nssf_number).length;
  const unregisteredCount = employees.filter((e) => !e.nssf_number).length;

  return {
    employees,
    filtered,
    loading,
    saving,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    importModal,
    setImportModal,
    saveEmployee,
    bulkImport,
    loadData,
    registeredCount,
    unregisteredCount,
    migrationNeeded,
  };
}

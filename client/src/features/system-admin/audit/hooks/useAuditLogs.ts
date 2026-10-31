import { useState, useCallback, useEffect } from "react";
import { api } from "@/shared/lib/apiClient";
import { asResult } from "@/features/workforce/onboarding/services/lookups";
import { useBranchScope } from "@/context/BranchContext";
import type { AuditLog } from "../types";
import { toast } from "@/components/Toast";

export function useAuditLogs() {
  const { isSuperAdmin, targetBranch, isPartnerBranchBlocked, userBranchName, userBranchId } = useBranchScope();

  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [isLive, setIsLive] = useState(false);
  const [newCount, setNewCount] = useState(0);

  const fetchLogs = useCallback(async () => {
    if (isPartnerBranchBlocked) {
      setLogs([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    // Read-only server endpoint; it already limits branch-bound audit viewers to their branch.
    const { data, error } = await asResult(api.get<AuditLog[]>("/audit-logs?limit=300"));
    if (error) console.error("Failed to fetch audit logs:", error);
    // Super Admin has enterprise-wide visibility and filters by Business Unit on the page.
    const branchToScope = !isSuperAdmin ? targetBranch || userBranchId : null;
    setLogs((data || []).filter((log) => !branchToScope || log.branch_id === branchToScope));
    setLoading(false);
  }, [isPartnerBranchBlocked, targetBranch, isSuperAdmin, userBranchId]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  useEffect(() => {
    if (isPartnerBranchBlocked) return;

    // Poll instead of subscribing to Supabase Realtime; count entries that were not there before.
    let known: Set<string> | null = null;
    const poll = async () => {
      if (document.visibilityState !== "visible") return;
      const { data } = await asResult(api.get<AuditLog[]>("/audit-logs?limit=300"));
      if (!data) return;
      const effectiveBranch = !isSuperAdmin ? targetBranch || userBranchId : null;
      const rows = data.filter((log) => !effectiveBranch || log.branch_id === effectiveBranch);
      if (known) {
        const added = rows.filter((log) => !known!.has(log.id)).length;
        if (added) {
          setLogs(rows);
          setNewCount((c) => c + added);
          setTimeout(() => setNewCount((c) => Math.max(0, c - added)), 5000);
        }
      }
      known = new Set(rows.map((log) => log.id));
      setIsLive(true);
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 30_000);
    return () => window.clearInterval(timer);
  }, [isPartnerBranchBlocked, targetBranch, isSuperAdmin, userBranchId]);

  /** Audit entries are permanent; the server offers no delete, so this intentionally does nothing. */
  const deleteLogs = useCallback(async (ids: string[]) => {
    if (ids.length) toast("Not Allowed", "Audit log entries are permanent and cannot be deleted.", "info");
  }, []);

  return {
    logs,
    loading,
    isLive,
    newCount,
    isPartnerBranchBlocked,
    userBranchName,
    userBranchId,
    fetchLogs,
    deleteLogs,
  };
}

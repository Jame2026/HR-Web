import { useState, useEffect, useCallback } from "react";
import type { Employee, LeaveRequest } from "@/features/time-attendance/leave/types";
import { normalizeLeaveRequest } from "@/features/time-attendance/leave/hooks/useLeaveData";
import { useSelfServiceLeaveMetadata } from "./useSelfServiceLeaveMetadata";
import { asResult } from "@/features/workforce/onboarding/services/lookups";
import { leavesFor } from "@/features/self-service/self-service/services/selfServiceApi";

interface CachedLeaveData {
  employeeId: string;
  requests: LeaveRequest[];
  timestamp: number;
}

let cachedLeaveData: CachedLeaveData | null = null;

export function invalidateSelfServiceLeaveCache() {
  cachedLeaveData = null;
}

interface UseSelfServiceLeaveDataProps {
  employeeId: string;
  initialEmployee?: Employee | null;
  onStatusToast: (type: "success" | "error", message: string) => void;
}

export function useSelfServiceLeaveData({
  employeeId,
  initialEmployee,
  onStatusToast,
}: UseSelfServiceLeaveDataProps) {
  const isCacheHit = Boolean(cachedLeaveData && cachedLeaveData.employeeId === employeeId);
  const [requests, setRequests] = useState<LeaveRequest[]>(() =>
    isCacheHit && cachedLeaveData ? cachedLeaveData.requests : []
  );
  const [loading, setLoading] = useState<boolean>(() => !isCacheHit);

  const meta = useSelfServiceLeaveMetadata({
    employeeId,
    initialEmployee,
  });

  const fetchLeave = useCallback(async () => {
    if (!employeeId) return;
    if (!cachedLeaveData || cachedLeaveData.employeeId !== employeeId) {
      setLoading(true);
    }
    try {
      let empIds = [employeeId];
      const matchEmail = meta.currentEmployee?.email || initialEmployee?.email;
      const matchPhone = meta.currentEmployee?.phone || initialEmployee?.phone;
      const matchFirst = meta.currentEmployee?.first_name || initialEmployee?.first_name;
      const matchLast = meta.currentEmployee?.last_name || initialEmployee?.last_name;

      const filters: string[] = [];
      if (matchEmail) filters.push(`email.ilike.${matchEmail.trim().toLowerCase()}`);
      if (matchPhone) filters.push(`phone.eq.${matchPhone.trim()}`);
      if (matchFirst && matchLast) {
        filters.push(`and(first_name.ilike.${matchFirst.trim()},last_name.ilike.${matchLast.trim()})`);
      }

      if (filters.length > 0) {
        // Duplicate employee rows are no longer merged: the server only returns leave the caller may see.
        const siblings: Array<{ id: string }> = [];
        if (siblings && siblings.length > 0) {
          empIds = Array.from(new Set([...empIds, ...siblings.map((s) => s.id)]));
        }
      }

      const { data } = await asResult(leavesFor(empIds));
      const normalized = ((data as LeaveRequest[]) || []).map(normalizeLeaveRequest);
      cachedLeaveData = { employeeId, requests: normalized, timestamp: Date.now() };
      setRequests(normalized);
    } catch (err) {
      console.error("Error fetching self-service leave:", err);
    } finally {
      setLoading(false);
    }
  }, [
    employeeId,
    meta.currentEmployee?.email,
    meta.currentEmployee?.phone,
    meta.currentEmployee?.first_name,
    meta.currentEmployee?.last_name,
    initialEmployee,
  ]);

  useEffect(() => {
    fetchLeave();
  }, [fetchLeave]);

  // Real-time subscription: live updates without refresh
  useEffect(() => {
    if (!employeeId) return;
    // Poll instead of subscribing to Supabase Realtime; toast when a request becomes approved or rejected.
    let previous: Map<string, string> | null = null;
    const poll = async () => {
      if (document.visibilityState !== "visible") return;
      const { data } = await asResult(leavesFor([employeeId]));
      if (!data) return;
      const next = data.map((row) => normalizeLeaveRequest(row as LeaveRequest));
      if (previous) {
        for (const request of next) {
          const before = previous.get(request.id);
          if (before && before !== request.status && (request.status === "approved" || request.status === "rejected")) {
            onStatusToast(
              request.status === "approved" ? "success" : "error",
              request.status === "approved" ? "Your leave request was approved!" : "Your leave request was rejected."
            );
          }
        }
        setRequests(next);
        cachedLeaveData = { employeeId, requests: next, timestamp: Date.now() };
      }
      previous = new Map(next.map((request) => [request.id, request.status]));
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 60_000);

    return () => window.clearInterval(timer);
  }, [employeeId, onStatusToast]);

  return {
    requests,
    loading,
    entitlement: meta.entitlement,
    currentEmployee: meta.currentEmployee,
    allEmployees: meta.allEmployees,
    myApproverName: meta.myApproverName,
    hrApprovers: meta.hrApprovers,
    leaveTypePolicies: meta.leaveTypePolicies,
    fetchLeave,
  };
}

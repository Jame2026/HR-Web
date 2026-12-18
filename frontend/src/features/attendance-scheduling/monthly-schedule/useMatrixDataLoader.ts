import { useState, useCallback, useEffect } from "react";
import { api } from "@/shared/lib/apiClient";
import {
  getScheduleMatrix,
  listLegacyScheduleTemplates,
  type ScheduleOverrideRecord,
} from "@/features/attendance-scheduling/attendance-logs/services/attendanceSettingsService";
import { compareBiometricIds } from "@/lib/biometricUtils";
import { getJobStatusBadge } from "@/features/employees-hr";

export function useMatrixDataLoader(_targetBranch: string | null, currentDate: Date, _isSuperAdmin: boolean = false) {
  const [loading, setLoading] = useState(true);
  const [rawEmployees, setRawEmployees] = useState<any[]>([]);
  const [templateAssignments, setTemplateAssignments] = useState<Record<string, any>>({});
  const [templatesById, setTemplatesById] = useState<Record<string, any>>({});
  const [rawTemplates, setRawTemplates] = useState<any[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<Record<string, any>>({});
  const [rawShifts, setRawShifts] = useState<any[]>([]);
  const [shiftAssignments, setShiftAssignments] = useState<any[]>([]);
  const [scheduleOverrides, setScheduleOverrides] = useState<ScheduleOverrideRecord[]>([]);

  const loadMatrixData = useCallback(async () => {
    setLoading(true);
    try {
      const month = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, "0")}`;
      // Employees, attendance and assignments are scoped on the server by the attendance module + branch rule.
      const [matrix, sysValue, legacyTemplates] = await Promise.all([
        getScheduleMatrix(month),
        api.get<{ value: string | null }>("/attendance/settings/schedule_templates").catch(() => null),
        listLegacyScheduleTemplates().catch(() => [] as any[]),
      ]);
      const empRes = { data: matrix.employees };
      const attRes = { data: matrix.attendance };
      const sysRes = { data: sysValue };
      const tmplRes = { data: legacyTemplates };
      const assignRes = { data: matrix.templateAssignments };
      const shiftRes = { data: matrix.shifts };
      const shiftAssignRes = { data: matrix.shiftAssignments };

      const isExitStaff = (emp: any) => {
        const { jobStatus } = getJobStatusBadge(emp.status);
        return jobStatus === "Exited";
      };

      const empList = ((empRes.data || []) as any[])
        .filter((emp) => !isExitStaff(emp))
        .slice()
        .sort((a, b) => compareBiometricIds(a.biometric_user_id, b.biometric_user_id));

      setRawEmployees(empList);
      setRawShifts(shiftRes.data || []);
      setShiftAssignments(shiftAssignRes.data || []);
      setScheduleOverrides(matrix.scheduleOverrides || []);

      const allTemplates: any[] = [];
      if (sysRes.data?.value) {
        try {
          const parsed = typeof sysRes.data.value === "string" ? JSON.parse(sysRes.data.value) : sysRes.data.value;
          if (Array.isArray(parsed)) allTemplates.push(...parsed);
        } catch {
          // ignore parse errors
        }
      }

      try {
        const local = localStorage.getItem("hrm_ops_schedule_templates_v1");
        if (local) {
          const parsed = JSON.parse(local);
          if (Array.isArray(parsed)) {
            parsed.forEach((lt) => {
              if (!allTemplates.some((t) => t.id === lt.id)) allTemplates.push(lt);
            });
          }
        }
      } catch {
        // ignore localStorage errors
      }

      if (allTemplates.length === 0) {
        (tmplRes.data || []).forEach((t: any) => {
          if (!t.deleted_at && !allTemplates.some((existing) => existing.id === t.id)) {
            allTemplates.push(t);
          }
        });
      }
      setRawTemplates(allTemplates);

      const tmplMap: Record<string, any> = {};
      const assignMap: Record<string, any> = {};
      allTemplates.forEach((t: any) => {
        tmplMap[t.id] = t;
        if (Array.isArray(t.assigned_employee_ids)) {
          t.assigned_employee_ids.forEach((empId: string) => {
            assignMap[empId] = t.id;
          });
        }
      });

      (assignRes.data || []).forEach((a: any) => {
        const parentTmpl = tmplMap[a.template_id];
        if (!assignMap[a.employee_id] && parentTmpl && !Array.isArray(parentTmpl.assigned_employee_ids)) {
          assignMap[a.employee_id] = a.template_id;
        }
      });

      setTemplatesById(tmplMap);
      setTemplateAssignments(assignMap);

      const attMap: Record<string, any> = {};
      (attRes.data || []).forEach((r: any) => {
        attMap[`${r.employee_id}_${r.date}`] = r;
      });
      setAttendanceRecords(attMap);
    } catch (err) {
      console.error("Failed to load matrix data:", err);
    } finally {
      setLoading(false);
    }
  }, [currentDate]);

  useEffect(() => {
    loadMatrixData();
  }, [loadMatrixData]);

  return {
    loading,
    rawEmployees,
    rawShifts,
    rawTemplates,
    shiftAssignments,
    scheduleOverrides,
    setScheduleOverrides,
    templateAssignments,
    templatesById,
    attendanceRecords,
    loadMatrixData,
  };
}

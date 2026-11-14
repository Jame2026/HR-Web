import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { logActivity } from "@/lib/audit";
import type { Tool, ToolAssignment } from "../types";

interface UseToolsMutationsProps {
  actorName: string;
  canManage: boolean;
  loadData: () => Promise<void>;
  assignments: ToolAssignment[];
}

export function useToolsMutations({
  actorName,
  canManage,
  loadData,
  assignments,
}: UseToolsMutationsProps) {
  const [saving, setSaving] = useState(false);
  const [selectedTool, setSelectedTool] = useState<Tool | null>(null);
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assignTargetTool, setAssignTargetTool] = useState<Tool | null>(null);
  const [assignEmployeeIds, setAssignEmployeeIds] = useState<string[]>([]);
  const [assignSearch, setAssignSearch] = useState("");
  const [assignDeptFilter, setAssignDeptFilter] = useState("All");

  const openAssign = (tool: Tool) => {
    setAssignTargetTool(tool);
    setAssignEmployeeIds([]);
    setAssignSearch("");
    setAssignDeptFilter("All");
    setAssignModalOpen(true);
  };

  const handleGrantAccess = useCallback(async () => {
    if (!assignTargetTool || assignEmployeeIds.length === 0 || saving || !canManage) return;
    setSaving(true);

    const alreadyAssigned = new Set(
      assignments.filter((a) => a.tool_id === assignTargetTool.id).map((a) => a.employee_id)
    );
    const newIds = assignEmployeeIds.filter((id) => !alreadyAssigned.has(id));

    if (newIds.length === 0) {
      toast(appUiText("Already Assigned"), appUiText("All selected staff already have active access."), "warning");
      setSaving(false);
      return;
    }

    try {
      await api.post(`/tools/${assignTargetTool.id}/assignments`, { employeeIds: newIds });
      toast(appUiText("Access Granted"), appUiText("Granted access to {{value0}} employee(s).", { value0: (newIds.length) }), "success");
      logActivity({
        module: "tools", action: "created", entityType: "tool_assignment", actorName, actorRole: "HR",
        description: `Granted access to ${assignTargetTool.name} for ${newIds.length} employee(s)`,
      });
      setAssignModalOpen(false);
      setAssignEmployeeIds([]);
      await loadData();
    } catch {
      toast(appUiText("Error"), appUiText("Failed to grant tool permissions"), "error");
    } finally {
      setSaving(false);
    }
  }, [assignTargetTool, assignEmployeeIds, saving, canManage, assignments, actorName, loadData]);

  const handleRevokeAccess = useCallback(
    async (assignmentId: number, empName: string, toolName: string) => {
      if (!canManage) return;
      try {
        await api.post(`/tools/assignments/${assignmentId}/revoke`);
        toast(appUiText("Access Revoked"), appUiText("Revoked access from {{value0}}.", { value0: (empName) }), "success");
        logActivity({
          module: "tools",
          action: "updated",
          entityType: "tool_assignment",
          actorName,
          actorRole: "HR",
          description: `Revoked access to ${toolName} from ${empName}`,
        });
        await loadData();
      } catch { toast(appUiText("Error"), appUiText("Failed to revoke tool permissions"), "error"); }
    },
    [canManage, actorName, loadData]
  );

  const handleToggleStatus = useCallback(
    async (tool: Tool) => {
      if (!canManage) return;
      const newStatus = tool.status === "active" ? "inactive" : "active";
      try {
        await api.post(`/tools/${tool.id}/status`, { status: newStatus });
        toast(appUiText("Status Updated"), appUiText("{{value0}} is now {{value1}}", { value0: (tool.name), value1: (newStatus.toUpperCase()) }), "success");
        logActivity({
          module: "tools", action: "updated", entityType: "tool", entityId: tool.id.toString(), actorName, actorRole: "HR",
          description: `Changed status of ${tool.name} to ${newStatus}`,
        });
        await loadData();
      } catch {
        toast(appUiText("Error"), appUiText("Failed to update tool status"), "error");
      }
    },
    [canManage, actorName, loadData]
  );

  return {
    saving,
    selectedTool,
    setSelectedTool,
    assignModalOpen,
    setAssignModalOpen,
    assignTargetTool,
    assignEmployeeIds,
    setAssignEmployeeIds,
    assignSearch,
    setAssignSearch,
    assignDeptFilter,
    setAssignDeptFilter,
    openAssign,
    handleGrantAccess,
    handleRevokeAccess,
    handleToggleStatus,
  };
}

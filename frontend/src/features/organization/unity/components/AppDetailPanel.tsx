import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback, useRef } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { UnityApp, AppAccess, AppUsageLog, Employee } from "../types";
import { AppDetailHeader } from "./AppDetailHeader";
import { AppAccessTab } from "./AppAccessTab";
import { AppActivityTab } from "./AppActivityTab";
import { AppInfoTab } from "./AppInfoTab";
import { GrantAppAccessModal } from "./GrantAppAccessModal";

interface AppDetailPanelProps {
  app: UnityApp;
  accesses: AppAccess[];
  usageLogs: AppUsageLog[];
  employees: Employee[];
  onClose: () => void;
  onRefresh: () => void;
}

export default function AppDetailPanel({
  app,
  accesses,
  usageLogs,
  employees,
  onClose,
  onRefresh,
}: AppDetailPanelProps) {
  const [activeTab, setActiveTab] = useState<"access" | "activity" | "info">("access");
  const [grantModal, setGrantModal] = useState(false);
  const [selectedEmpIds, setSelectedEmpIds] = useState<string[]>([]);
  const [selectedLevel, setSelectedLevel] = useState("user");
  const [saving, setSaving] = useState(false);

  const grantRequest = useRef<{ payload: string; key: string } | null>(null);
  const revokeRequests = useRef(new Map<number, string>());

  const appLogs = usageLogs.filter((l) => l.app_id === app.id);
  const appAccesses = accesses.filter((a) => a.app_id === app.id && a.is_active);
  const totalMinutes = appLogs.reduce((s, l) => s + (l.duration_minutes || 0), 0);

  const grantedIds = new Set(appAccesses.map((a) => a.employee_id));
  const availableEmployees = employees.filter((e) => !grantedIds.has(e.id));

  const handleGrant = useCallback(async () => {
    if (selectedEmpIds.length === 0) return;
    setSaving(true);
    try {
      const payload = { employee_ids: [...selectedEmpIds].sort(), access_level: selectedLevel };
      const fingerprint = JSON.stringify({ app_id: app.id, ...payload });
      if (grantRequest.current?.payload !== fingerprint) {
        grantRequest.current = { payload: fingerprint, key: crypto.randomUUID() };
      }
      await api.put(`/organization/unity-apps/${app.id}/access`, payload, {
        headers: { "Idempotency-Key": grantRequest.current.key },
      });
      grantRequest.current = null;
      toast(appUiText("Success"), appUiText("Access granted to {{value0}} employees.", { value0: (selectedEmpIds.length) }), "success");
      setGrantModal(false);
      setSelectedEmpIds([]);
      onRefresh();
    } catch (error) {
      toast(appUiText("Error"), error instanceof Error ? error.message : appUiText("Failed to grant access"), "error");
    } finally {
      setSaving(false);
    }
  }, [selectedEmpIds, selectedLevel, app.id, onRefresh]);

  const handleRevoke = useCallback(
    async (accessId: number, empName: string) => {
      try {
        const key = revokeRequests.current.get(accessId) || crypto.randomUUID();
        revokeRequests.current.set(accessId, key);
        await api.delete(`/organization/unity-apps/${app.id}/access/${accessId}`, {
          headers: { "Idempotency-Key": key },
        });
        revokeRequests.current.delete(accessId);
        toast(appUiText("Success"), appUiText("Access revoked for {{value0}}", { value0: (empName) }), "success");
        onRefresh();
      } catch (error) {
        toast(appUiText("Error"), error instanceof Error ? error.message : appUiText("Failed to revoke access"), "error");
      }
    },
    [app.id, onRefresh]
  );

  return (
    <div className="fixed inset-0 z-50 flex animate-in fade-in duration-100">
      <div className="flex-1 bg-black/20" onClick={onClose} />
      <div className="w-full sm:w-[480px] bg-white h-full overflow-y-auto flex flex-col shadow-2xl animate-in slide-in-from-right duration-200">
        {/* Header with App Info and Tabs */}
        <AppDetailHeader
          app={app}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          onClose={onClose}
        />

        {/* Tab Content */}
        <div className="flex-1 p-6">
          {activeTab === "access" && (
            <AppAccessTab
              appAccesses={appAccesses}
              onOpenGrant={() => setGrantModal(true)}
              onRevoke={handleRevoke}
            />
          )}

          {activeTab === "activity" && (
            <AppActivityTab appLogs={appLogs} totalMinutes={totalMinutes} />
          )}

          {activeTab === "info" && <AppInfoTab app={app} />}
        </div>
      </div>

      {/* Grant Access Modal */}
      <GrantAppAccessModal
        open={grantModal}
        app={app}
        availableEmployees={availableEmployees}
        selectedEmpIds={selectedEmpIds}
        setSelectedEmpIds={setSelectedEmpIds}
        selectedLevel={selectedLevel}
        setSelectedLevel={setSelectedLevel}
        saving={saving}
        onGrant={handleGrant}
        onClose={() => setGrantModal(false)}
      />
    </div>
  );
}
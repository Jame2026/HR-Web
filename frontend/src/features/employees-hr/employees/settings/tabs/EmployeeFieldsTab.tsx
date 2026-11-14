import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { useCallback, useEffect, useState } from "react";
import { toast } from "@/components/Toast";
import { api } from "@/shared/lib/apiClient";

export interface EmployeeFieldInfoSettings {
  showAchievementInfo: boolean;
  showEducationInfo: boolean;
  showTrainingInfo: boolean;
  showEmergencyContact: boolean;
  showEmploymentHistoryInfo: boolean;
  showFamilyMemberInfo: boolean;
  showIdentificationInfo: boolean;
}

const DEFAULT_SETTINGS: EmployeeFieldInfoSettings = {
  showAchievementInfo: true,
  showEducationInfo: true,
  showTrainingInfo: true,
  showEmergencyContact: true,
  showEmploymentHistoryInfo: true,
  showFamilyMemberInfo: true,
  showIdentificationInfo: true,
};

const FIELD_CONFIGS: { key: keyof EmployeeFieldInfoSettings; label: string }[] = [
  { key: "showAchievementInfo", label: "Show Archievement Info" },
  { key: "showEducationInfo", label: "Show Education Info" },
  { key: "showTrainingInfo", label: "Show Training Info" },
  { key: "showEmergencyContact", label: "Show Emergency Contact" },
  { key: "showEmploymentHistoryInfo", label: "Show Employment History Info" },
  { key: "showFamilyMemberInfo", label: "Show Family Member Info" },
  { key: "showIdentificationInfo", label: "Show Identification Info" },
];

function isFieldInfoSettings(value: unknown): value is Partial<EmployeeFieldInfoSettings> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function EmployeeFieldsTab() {
  const $ui = useAppUiText();
  const [fieldSettings, setFieldSettings] = useState<EmployeeFieldInfoSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadFieldSettings = useCallback(async () => {
    try {
      setLoading(true);
      const data = await api.get<{ field_info_config?: unknown } | null>("/employees/settings");
      if (isFieldInfoSettings(data?.field_info_config)) {
        setFieldSettings({ ...DEFAULT_SETTINGS, ...data.field_info_config });
      }
    } catch (error: any) {
      console.error("Failed to load employee field visibility settings:", error);
      toast(appUiText("Error"), error.message || appUiText("Could not load field visibility settings"), "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFieldSettings();
  }, [loadFieldSettings]);

  const handleToggle = async (key: keyof EmployeeFieldInfoSettings) => {
    const nextVal = !fieldSettings[key];
    const updated = {
      ...fieldSettings,
      [key]: nextVal,
    };
    try {
      setSaving(true);
      await api.put("/employees/settings/field-info", { field_info_config: updated });
      setFieldSettings(updated);
      toast(appUiText("Saved"), appUiText("Field visibility setting updated"), "success");
    } catch (error: any) {
      console.error("Failed to save employee field visibility setting:", error);
      toast(appUiText("Error"), error.message || appUiText("Failed to save field visibility setting"), "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl font-sans">
      <h3 className="text-xs font-bold text-[#1976D2] tracking-wider uppercase pb-2 border-b border-border">{$ui("EMPLOYEE FIELD INFO")}</h3>

      <div className="space-y-4 pt-1">
        {FIELD_CONFIGS.map(({ key, label }) => (
          <label
            key={key}
            className="flex items-center gap-3 cursor-pointer select-none group w-fit"
          >
            <input
              type="checkbox"
              checked={fieldSettings[key]}
              onChange={() => handleToggle(key)}
              disabled={loading || saving}
              className="w-4 h-4 rounded border-input text-[#1976D2] focus:ring-0 cursor-pointer accent-[#1976D2]"
            />
            <span className="text-xs text-foreground font-normal group-hover:text-foreground dark:group-hover:text-white transition-colors">
              {$ui(label)}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}

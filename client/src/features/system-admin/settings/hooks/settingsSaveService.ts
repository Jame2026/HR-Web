import { api } from "@/shared/lib/apiClient";
import { formatTimeSeconds, TIME_FIELD_KEYS } from "./settingsScheduleUtils";
import { saveSystemSettings } from "@/features/system-admin/settings/services/systemSettingsApi";

export async function saveSiteSingleSetting(siteId: string, key: string, val: string) {
  const updatePayload: Record<string, any> = {};
  if (key === "is_four_punch_enabled") {
    updatePayload.is_four_punch_enabled = val === "true";
  } else if (key === "late_grace_minutes" || key === "early_leave_grace_minutes") {
    updatePayload[key] = parseInt(val, 10) || 15;
  } else {
    updatePayload[key] = formatTimeSeconds(val);
  }

  try {
    await api.patch(`/reference/work-locations/${encodeURIComponent(siteId)}/schedule`, { settings: updatePayload });
    return { error: null };
  } catch (error) {
    return { error };
  }
}

export async function saveBranchSingleSetting(branchId: string, key: string, val: string) {
  const updateVal =
    key === "late_grace_minutes" || key === "early_leave_grace_minutes"
      ? parseInt(val, 10) || 15
      : formatTimeSeconds(val);

  try {
    await api.patch(`/reference/branches/${encodeURIComponent(branchId)}/schedule`, { settings: { [key]: updateVal } });
    return { error: null };
  } catch (error) {
    return { error };
  }
}

export async function saveSystemSingleSetting(key: string, val: string) {
  return saveSystemSettings([{ key, value: val }]);
}

export async function saveSiteBatch(
  siteId: string,
  changedKeys: string[],
  edited: Record<string, string>
) {
  const sitePayload: Record<string, any> = {};
  const systemKeys: string[] = [];

  for (const key of changedKeys) {
    if (key === "is_four_punch_enabled") {
      sitePayload.is_four_punch_enabled = edited[key] === "true";
    } else if (key === "late_grace_minutes" || key === "early_leave_grace_minutes") {
      sitePayload[key] = parseInt(edited[key], 10) || 15;
    } else if ((TIME_FIELD_KEYS as readonly string[]).includes(key)) {
      sitePayload[key] = formatTimeSeconds(edited[key]);
    } else {
      systemKeys.push(key);
    }
  }

  if (Object.keys(sitePayload).length > 0) {
    await api.patch(`/reference/work-locations/${encodeURIComponent(siteId)}/schedule`, { settings: sitePayload });
  }

  for (const key of systemKeys) {
<<<<<<< HEAD
    const { error } = await saveSystemSettings([{ key, value: edited[key] }]);
=======
    const { error } = await saveSystemSettings([{ key: key, ...{ value: edited[key] } }]);
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
    if (error) throw error;
  }
}

export async function saveBranchBatch(
  branchId: string,
  changedKeys: string[],
  edited: Record<string, string>
) {
  const branchPayload: Record<string, any> = {};
  const systemKeys: string[] = [];

  for (const key of changedKeys) {
    if (key === "late_grace_minutes" || key === "early_leave_grace_minutes") {
      branchPayload[key] = parseInt(edited[key], 10) || 15;
    } else if ((TIME_FIELD_KEYS as readonly string[]).includes(key)) {
      branchPayload[key] = formatTimeSeconds(edited[key]);
    } else {
      systemKeys.push(key);
    }
  }

  if (Object.keys(branchPayload).length > 0) {
    await api.patch(`/reference/branches/${encodeURIComponent(branchId)}/schedule`, { settings: branchPayload });
  }

  for (const key of systemKeys) {
<<<<<<< HEAD
    const { error } = await saveSystemSettings([{ key, value: edited[key] }]);
=======
    const { error } = await saveSystemSettings([{ key: key, ...{ value: edited[key] } }]);
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
    if (error) throw error;
  }
}

export async function saveSystemBatch(
  changedKeys: string[],
  edited: Record<string, string>
) {
  for (const key of changedKeys) {
    const { error } = await saveSystemSettings([{ key, value: edited[key] }]);
    if (error) throw error;
  }
}

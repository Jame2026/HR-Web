import { useEffect, useState } from "react";
import { fetchLeaveSettings, type LeaveTypeSetting } from "../services/leaveSettingsService";
import { invalidateLeaveTypeOptions, seedLeaveTypes, type LeaveTypeOption } from "../utils/leaveTypeResolver";

/**
 * The live `leave_types` table as badge-ready options.
 *
 * Sourced from the leave settings endpoint the Leave page already calls, so saving a
 * type in the admin form immediately updates every badge — a new type needs no code
 * change to appear with its own colour in Leave Records and Attendance Logs.
 */
export function useLeaveTypeOptions(): LeaveTypeOption[] {
  const [types, setTypes] = useState<LeaveTypeOption[]>(() => seedLeaveTypes());

  useEffect(() => {
    let cancelled = false;

    const apply = (rows: LeaveTypeSetting[]) => {
      if (cancelled || !rows.length) return;
      setTypes(rows.map((row) => ({
        id: row.id,
        code: row.short_code || row.code,
        name: row.name,
        color: row.color || "",
        isUnpaid: row.is_unpaid,
      })));
    };

    fetchLeaveSettings().then(apply).catch(() => { /* keep the seed palette */ });

    const onSaved = (event: Event) => {
      const detail = (event as CustomEvent<LeaveTypeSetting[]>).detail;
      invalidateLeaveTypeOptions();
      if (Array.isArray(detail)) apply(detail);
      else fetchLeaveSettings(true).then(apply).catch(() => {});
    };
    window.addEventListener("leave_types_settings_updated", onSaved);

    return () => {
      cancelled = true;
      window.removeEventListener("leave_types_settings_updated", onSaved);
    };
  }, []);

  return types;
}

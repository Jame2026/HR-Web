import { uiText as appUiText } from "@/i18n/ui-text";
import { fetchTimeRequestSchedule } from "../../services/timeRequestService";
import { useMemo, useRef } from "react";
import type { Dispatch, SetStateAction } from "react";
import type { AttendanceRecord, Employee } from "../../types";
import { toast } from "@/components/Toast";
import { formatClockTimeString, getShiftDetailsForDate, type TimeRequestRowItem } from "./timeRequestViewUtils";

interface Props {
  employeeAttendanceLogs: AttendanceRecord[]; browseSelectedIds: Record<string, boolean>;
  setBrowseSelectedIds: Dispatch<SetStateAction<Record<string, boolean>>>;
  rows: TimeRequestRowItem[]; setRows: Dispatch<SetStateAction<TimeRequestRowItem[]>>;
  selectedEmployeeId: string; setChosenEmployeeId: Dispatch<SetStateAction<string>>; isSelfRequest: boolean;
  setBrowseModalOpen: Dispatch<SetStateAction<boolean>>; customDateInput: string;
}

/**
 * Manage draft correction rows without duplicate dates or mixed employees.
 */
export function useTimeRequestBrowseActions({ employeeAttendanceLogs, browseSelectedIds, setBrowseSelectedIds, rows, setRows, selectedEmployeeId, setChosenEmployeeId, isSelfRequest, setBrowseModalOpen, customDateInput }: Readonly<Props>) {
  const currentSelection = useRef({ employeeId: selectedEmployeeId, date: customDateInput });
  currentSelection.current = { employeeId: selectedEmployeeId, date: customDateInput };
  const addingCustomDate = useRef(false);
  /**
   * Select/Unselect All in Browse Modal
   * Check whether every visible browse record is selected; empty lists return false.
   */
  const isAllBrowseSelected = useMemo(() => {
    if (employeeAttendanceLogs.length === 0) return false;
    return employeeAttendanceLogs.every((l) => browseSelectedIds[l.id.toString()]);
  }, [employeeAttendanceLogs, browseSelectedIds]);

  /**
   * Select or clear all visible browse records without submitting requests.
   */
  const handleToggleSelectAllBrowse = () => {
    if (isAllBrowseSelected) {
      setBrowseSelectedIds({});
    } else {
      const next: Record<string, boolean> = {};
      employeeAttendanceLogs.forEach((l) => {
        next[l.id.toString()] = true;
      });
      setBrowseSelectedIds(next);
    }
  };

  /**
   * Add selected records from Browse Modal into the TIME REQUEST INFO table
   * Add selected dates once, retaining punches and filling missing times from the schedule.
   */
  const handleConfirmBrowseSelection = () => {
    const newItems: TimeRequestRowItem[] = [];
    let updatedEmployee: Employee | null = null;

    Object.keys(browseSelectedIds).forEach((recId) => {
      if (!browseSelectedIds[recId]) return;
      const rec = employeeAttendanceLogs.find((r) => r.id.toString() === recId);
      if (!rec || rec.employee_id !== selectedEmployeeId) return;

      if (!updatedEmployee && rec.employees && rec.employee_id !== selectedEmployeeId) {
        updatedEmployee = rec.employees;
      }

      if (rows.some((existing) => existing.date === rec.date)) return;

      const origIn = formatClockTimeString(rec.clock_in);
      const origOut = formatClockTimeString(rec.clock_out);

      const shiftInfo = (rec as any).shift_info || getShiftDetailsForDate(rec.date);

      newItems.push({
        id: `row-${rec.id}`,
        date: rec.date,
        schedule: rec.shift_name || shiftInfo.title,
        originalClockIn: origIn,
        originalClockOut: origOut,
        newClockIn: origIn !== "N/A" ? origIn : shiftInfo.defaultIn,
        newClockOut: origOut !== "N/A" ? origOut : shiftInfo.defaultOut,
        remark: "",
      });
    });

    if (updatedEmployee && !isSelfRequest) {
      setChosenEmployeeId((updatedEmployee as Employee).id);
    }

    if (newItems.length > 0) {
      setRows((prev) => [...prev, ...newItems]);
      toast(appUiText("Records Added"), appUiText("Added {{value0}} attendance date(s) to adjustment list.", { value0: (newItems.length) }), "success");
    }

    setBrowseModalOpen(false);
    setBrowseSelectedIds({});
  };

  /**
   * Add custom date manually if no punch log exists
   * Add a unique manual date from its schedule; ignore stale or concurrent additions.
   */
  const handleAddCustomDate = async () => {
    if (!customDateInput || addingCustomDate.current) return;
    if (rows.some((r) => r.date === customDateInput)) {
      toast(appUiText("Duplicate Date"), appUiText("This date is already added to the list."), "warning");
      return;
    }

    if (!selectedEmployeeId) return;
    let shiftInfo: ReturnType<typeof getShiftDetailsForDate>;
    addingCustomDate.current = true;
    try {
      shiftInfo = getShiftDetailsForDate(customDateInput, await fetchTimeRequestSchedule(selectedEmployeeId, customDateInput));
    } catch {
      toast(appUiText("Validation Error"), appUiText("Unable to load the employee schedule. Please try again."), "error");
      return;
    } finally {
      addingCustomDate.current = false;
    }
    if (currentSelection.current.employeeId !== selectedEmployeeId || currentSelection.current.date !== customDateInput) return;

    setRows((prev) => [
      ...prev.filter((row) => row.date !== customDateInput),
      {
        id: `row-custom-${Date.now()}`,
        date: customDateInput,
        schedule: shiftInfo.title,
        originalClockIn: "N/A",
        originalClockOut: "N/A",
        newClockIn: shiftInfo.defaultIn,
        newClockOut: shiftInfo.defaultOut,
        remark: "",
      },
    ]);
    setBrowseModalOpen(false);
    toast(appUiText("Custom Date Added"), appUiText("Date {{value0}} added to adjustment list.", { value0: (customDateInput) }), "success");
  };

  /**
   * Remove an unsaved correction row by its local ID.
   */
  const handleRemoveRow = (rowId: string) => {
    setRows((prev) => prev.filter((r) => r.id !== rowId));
  };

  /**
   * Update one draft time or remark without changing other rows.
   */
  const handleUpdateRowTime = (rowId: string, field: "newClockIn" | "newClockOut" | "remark", val: string) => {
    setRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, [field]: val } : r)));
  };

  return { isAllBrowseSelected, handleToggleSelectAllBrowse, handleConfirmBrowseSelection, handleAddCustomDate, handleRemoveRow, handleUpdateRowTime };
}

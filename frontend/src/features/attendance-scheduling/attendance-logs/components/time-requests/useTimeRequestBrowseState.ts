import { uiText as appUiText } from "@/i18n/ui-text";
import { useMemo, useRef, useState } from "react";
import { toYMD, todayYMD } from "@/lib/date";
import { toast } from "@/components/Toast";
import { formatDMY } from "../../exports";

/**
 * Manage the browse date, filters, and selection; require an employee before opening.
 */
export function useTimeRequestBrowseState(selectedEmployeeId: string) {
  // Browse starts on today's date in the company timezone.
  const [browseModalOpen, setBrowseModalOpen] = useState(false);
  const [browseSearchQuery, setBrowseSearchQuery] = useState("");
  /**
   * Initialize browsing to the company's current date.
   */
  const [browseCurrentDate, setBrowseCurrentDate] = useState<string>(() => todayYMD());
  const [browseFilters, setBrowseFilters] = useState<{
    branch: string;
    workLocation: string;
    division: string;
    department: string;
    role: string;
    employmentType: string;
    employeeLevel: string;
  }>({
    branch: "",
    workLocation: "all",
    division: "all",
    department: "all",
    role: "all",
    employmentType: "all",
    employeeLevel: "",
  });
  const [browseSelectedIds, setBrowseSelectedIds] = useState<Record<string, boolean>>({});
  /**
   * Initialize the manual date to the company's current date.
   */
  const [customDateInput, setCustomDateInput] = useState<string>(() => todayYMD());

  /**
   * Check whether any organizational browse filter is active.
   */
  const hasActiveBrowseFilters = useMemo(() => {
    return (
      Boolean(browseFilters.branch) ||
      browseFilters.workLocation !== "all" ||
      browseFilters.division !== "all" ||
      browseFilters.department !== "all" ||
      browseFilters.role !== "all" ||
      browseFilters.employmentType !== "all" ||
      Boolean(browseFilters.employeeLevel)
    );
  }, [browseFilters]);

  const datePickerInputRef = useRef<HTMLInputElement>(null);

  /**
   * Show the selected day as a date range.
   * Display the selected browse day as a single-day range.
   */
  const browseDateLabel = useMemo(() => {
    const formatted = formatDMY(browseCurrentDate || todayYMD()).dmy;
    return `${formatted} - ${formatted}`;
  }, [browseCurrentDate]);

  /**
   * Navigate by day: Previous Day (<)
   * Move browsing to the previous calendar day.
   */
  const handlePrevDay = () => {
    const d = new Date(browseCurrentDate + "T00:00:00");
    d.setDate(d.getDate() - 1);
    setBrowseCurrentDate(toYMD(d));
  };

  /**
   * Navigate by day: Next Day (>)
   * Move browsing to the next calendar day.
   */
  const handleNextDay = () => {
    const d = new Date(browseCurrentDate + "T00:00:00");
    d.setDate(d.getDate() + 1);
    setBrowseCurrentDate(toYMD(d));
  };

  /**
   * Require an employee, reset browse controls, and open the dialog.
   */
  const handleOpenBrowse = () => {
                  if (!selectedEmployeeId) {
                    toast(appUiText("Select Employee"), appUiText("Please select an employee first before browsing logs."), "warning");
                    return;
                  }
                  const today = todayYMD();
                  setBrowseCurrentDate(today);
                  setCustomDateInput(today);
                  setBrowseSelectedIds({});
                  setBrowseSearchQuery("");
                  setBrowseFilters({
                    branch: "",
                    workLocation: "all",
                    division: "all",
                    department: "all",
                    role: "all",
                    employmentType: "all",
                    employeeLevel: "",
                  });
                  setBrowseModalOpen(true);

  };

  return { browseModalOpen, setBrowseModalOpen, browseSearchQuery, setBrowseSearchQuery, browseCurrentDate, setBrowseCurrentDate, browseFilters, setBrowseFilters, browseSelectedIds, setBrowseSelectedIds, customDateInput, setCustomDateInput, hasActiveBrowseFilters, datePickerInputRef, browseDateLabel, handlePrevDay, handleNextDay, handleOpenBrowse };
}

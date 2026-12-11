import { uiText as appUiText } from "@/i18n/ui-text";
import { useMemo, useState } from "react";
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
  const [browseEndDate, setBrowseEndDate] = useState<string>(() => todayYMD());
  const [browseFilters, setBrowseFilters] = useState<{
    status: string;
    branch: string;
    workLocation: string;
    division: string;
    department: string;
    role: string;
    employmentType: string;
    employeeLevel: string;
  }>({
    status: "all",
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
      browseFilters.status !== "all" ||
      Boolean(browseFilters.branch) ||
      browseFilters.workLocation !== "all" ||
      browseFilters.division !== "all" ||
      browseFilters.department !== "all" ||
      browseFilters.role !== "all" ||
      browseFilters.employmentType !== "all" ||
      Boolean(browseFilters.employeeLevel)
    );
  }, [browseFilters]);
  /**
   * Display both inclusive boundaries of the browse range.
   */
  const browseDateLabel = useMemo(() => {
    const formatted = formatDMY(browseCurrentDate || todayYMD()).dmy;
    return `${formatted} - ${formatDMY(browseEndDate).dmy}`;
  }, [browseCurrentDate, browseEndDate]);

  /**
   * Navigate by day: Previous Day (<)
   * Move browsing to the previous calendar day.
   */
  const handlePrevDay = () => {
    const d = new Date(browseCurrentDate + "T00:00:00");
    d.setDate(d.getDate() - 1);
    setBrowseCurrentDate(toYMD(d));
    const end = new Date(browseEndDate + "T00:00:00");
    end.setDate(end.getDate() - 1);
    setBrowseEndDate(toYMD(end));
    setBrowseSelectedIds({});
  };

  /**
   * Navigate by day: Next Day (>)
   * Move browsing to the next calendar day.
   */
  const handleNextDay = () => {
    const d = new Date(browseCurrentDate + "T00:00:00");
    d.setDate(d.getDate() + 1);
    setBrowseCurrentDate(toYMD(d));
    const end = new Date(browseEndDate + "T00:00:00");
    end.setDate(end.getDate() + 1);
    setBrowseEndDate(toYMD(end));
    setBrowseSelectedIds({});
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
                  setBrowseEndDate(today);
                  setCustomDateInput(today);
                  setBrowseSelectedIds({});
                  setBrowseSearchQuery("");
                  setBrowseFilters({
                    status: "all",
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

  return { browseModalOpen, setBrowseModalOpen, browseSearchQuery, setBrowseSearchQuery, browseCurrentDate, setBrowseCurrentDate, browseFilters, setBrowseFilters, browseSelectedIds, setBrowseSelectedIds, customDateInput, setCustomDateInput, hasActiveBrowseFilters, browseEndDate, setBrowseEndDate, browseDateLabel, handlePrevDay, handleNextDay, handleOpenBrowse };
}

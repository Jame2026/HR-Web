import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import type { Employee, WorkLocation, AttendanceRecord } from "../../types";
import { createTimeRequest } from "../../services/timeRequestService";
import { toast } from "@/components/Toast";
import { toYMD, todayYMD } from "@/lib/date";
import { api } from "@/shared/lib/apiClient";
import { uploadFileToS3 } from "@/lib/s3-storage";
import { formatDMY } from "../../exports";
import { useCanCreateTimeRequest } from "../../hooks/useCanCreateTimeRequest";
import { LeaveEmployeeDetailsCard } from "@/features/time-attendance/leave/components/form/LeaveEmployeeDetailsCard";
import { FilterFlyoutMenu } from "../filters/FilterFlyoutMenu";

interface TimeRequestRowItem {
  id: string;
  date: string;
  schedule: string;
  originalClockIn: string;
  originalClockOut: string;
  newClockIn: string;
  newClockOut: string;
  remark: string;
}

interface CreateTimeRequestForViewProps {
  mode?: "self" | "for-employee";
  currentEmployee?: Employee | null;
  employees: Employee[];
  workLocations: WorkLocation[];
  branches?: { id: string; name: string }[];
  divisions?: string[];
  departments?: string[];
  positions?: string[];
  employeeTypes?: string[];
  employeeLevels?: string[];
  currentUserId?: string | null;
  actorName?: string;
  actorRole?: string;
  onBack: () => void;
  onSuccess: () => void;
  allRecords?: AttendanceRecord[];
}

export function CreateTimeRequestForView({
  mode = "for-employee",
  currentEmployee = null,
  employees,
  workLocations,
  branches = [],
  divisions = [],
  departments = [],
  positions = [],
  employeeTypes = [],
  employeeLevels = [],
  currentUserId,
  actorName = "HR Administrator",
  actorRole = "hr_admin",
  onBack,
  onSuccess,
  allRecords = [],
}: CreateTimeRequestForViewProps) {
  const canCreateTimeRequest = useCanCreateTimeRequest();
  const [hasEntered, setHasEntered] = useState(false);
  const isSelfRequest = mode === "self";
  const [chosenEmployeeId, setSelectedEmployeeId] = useState<string>("");
  const selectedEmployeeId = isSelfRequest ? currentEmployee?.id || "" : chosenEmployeeId;
  const [employeeSearchQuery, setEmployeeSearchQuery] = useState<string>("");
  const [isEmployeeDropdownOpen, setIsEmployeeDropdownOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [employeeFullDetails, setEmployeeFullDetails] = useState<any>(null);

  const [rows, setRows] = useState<TimeRequestRowItem[]>([]);
  const [generalRemark, setGeneralRemark] = useState<string>("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Approver states
  const [directSupervisor, setDirectSupervisor] = useState<Employee | null>(null);
  const [hrApprover, setHrApprover] = useState<Employee | null>(null);
  const [loadingApprovers, setLoadingApprovers] = useState(false);

  // Browse starts on today's date in the company timezone.
  const [browseModalOpen, setBrowseModalOpen] = useState(false);
  const [browseSearchQuery, setBrowseSearchQuery] = useState("");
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
  const [customDateInput, setCustomDateInput] = useState<string>(() => todayYMD());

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

  const dropdownRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const datePickerInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finishWithoutMotion = () => { if (reducedMotion.matches) setHasEntered(true); };
    finishWithoutMotion();
    reducedMotion.addEventListener("change", finishWithoutMotion);
    return () => reducedMotion.removeEventListener("change", finishWithoutMotion);
  }, []);

  // Show the selected day as a date range.
  const browseDateLabel = useMemo(() => {
    const formatted = formatDMY(browseCurrentDate || todayYMD()).dmy;
    return `${formatted} - ${formatted}`;
  }, [browseCurrentDate]);

  // Navigate by day: Previous Day (<)
  const handlePrevDay = () => {
    const d = new Date(browseCurrentDate + "T00:00:00");
    d.setDate(d.getDate() - 1);
    setBrowseCurrentDate(toYMD(d));
  };

  // Navigate by day: Next Day (>)
  const handleNextDay = () => {
    const d = new Date(browseCurrentDate + "T00:00:00");
    d.setDate(d.getDate() + 1);
    setBrowseCurrentDate(toYMD(d));
  };

  // Helper to parse clock time strings ("08:00:00" or "1970-01-01T08:00:00.000Z") to "HH:mm"
  const formatClockTimeString = (raw: string | null | undefined): string => {
    if (!raw) return "N/A";
    let s = raw;
    if (s.includes("T")) {
      s = s.split("T")[1];
    }
    return s.slice(0, 5);
  };

  // Resolve shift details and badge styling based on date and company schedule:
  // - Saturday: Half day 8:00 AM to 12:00 PM (4.00 Hours, default in: 08:00, out: 12:00)
  // - Weekdays: Full day 8:00 AM to 5:00 PM (8.00 Hours, default in: 08:00, out: 17:00)
  const getShiftDetailsForDate = (dateStr: string) => {
    const d = new Date(dateStr + "T00:00:00");
    const isSaturday = d.getDay() === 6;

    if (isSaturday) {
      // Saturday: Half day 8:00 AM to 12:00 PM (4.00 Hours)
      return {
        title: "FP - Shift 1 - 8:00AM - 12:00PM (Scan Breaks)",
        badges: [
          { label: "08:00 AM - 12:00 PM", color: "bg-[#00a896]" },
          { label: "4.00 Hours", color: "bg-[#06b6d4]" },
        ],
        defaultIn: "08:00",
        defaultOut: "12:00",
        hours: 4.0,
      };
    }

    // Standard Shift 1: 8:00 AM to 5:00 PM (8.00 Hours)
    return {
      title: "FP - Shift 1 - 8:00AM - 5:00PM (Scan Breaks)",
      badges: [
        { label: "08:00 AM - 12:00 PM", color: "bg-[#eb5757]" },
        { label: "01:00 PM - 05:00 PM", color: "bg-[#eb5757]" },
        { label: "8.00 Hours", color: "bg-[#eb5757]" },
      ],
      defaultIn: "08:00",
      defaultOut: "17:00",
      hours: 8.0,
    };
  };

  // Filter employees for dropdown (Screenshot 1)
  const filteredEmployees = useMemo(() => {
    if (!employeeSearchQuery.trim()) return employees.slice(0, 50);
    const q = employeeSearchQuery.toLowerCase();
    return employees.filter((e) => {
      const name = `${e.first_name || ""} ${e.last_name || ""}`.toLowerCase();
      const code = (e.employee_code || "").toLowerCase();
      const role = (e.role || (e as any).position || "").toLowerCase();
      const dept = (e.department || "").toLowerCase();
      return name.includes(q) || code.includes(q) || role.includes(q) || dept.includes(q);
    });
  }, [employees, employeeSearchQuery]);

  // Selected employee object
  const selectedEmployee = useMemo(() => {
    if (isSelfRequest) return currentEmployee;
    return employees.find((e) => e.id === selectedEmployeeId) || null;
  }, [isSelfRequest, currentEmployee, employees, selectedEmployeeId]);

  useEffect(() => {
    setRows([]);
    setBrowseSelectedIds({});
    setBrowseModalOpen(false);
  }, [selectedEmployeeId]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsEmployeeDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Load approvers when employee changes
  useEffect(() => {
    let cancelled = false;
    setDirectSupervisor(null);
    setHrApprover(null);
    setEmployeeFullDetails(null);
    if (!selectedEmployeeId) {
      setLoadingApprovers(false);
      return;
    }

    setLoadingApprovers(true);
    const loadApprovers = async () => {
      try {
        let empData: Employee | null = employees.find((e) => e.id === selectedEmployeeId) || null;
        if (!empData) {
          empData = await api.get<Employee>(`/employees/${selectedEmployeeId}`).catch(() => null);
        }
        if (!cancelled && empData) {
          setEmployeeFullDetails(empData);
        }
        const supervisorId = empData?.reports_to;
        let supervisor: Employee | null = null;
        if (supervisorId && supervisorId !== selectedEmployeeId) {
          supervisor = employees.find((employee) => employee.id === supervisorId) || null;
          if (!supervisor) {
            supervisor = await api.get<Employee>(`/employees/${supervisorId}`).catch(() => null);
          }
        }
        const hrMember = employees.find(
          (employee) => employee.id !== selectedEmployeeId &&
            (/hr|human resource/i.test(employee.department || "") || /hr|director|executive/i.test(employee.role || "")),
        ) || null;
        if (cancelled) return;
        setDirectSupervisor(supervisor);
        setHrApprover(hrMember);
      } catch (error) {
        if (!cancelled) console.error("Failed to load approvers:", error);
      } finally {
        if (!cancelled) setLoadingApprovers(false);
      }
    };
    void loadApprovers();
    return () => { cancelled = true; };
  }, [selectedEmployeeId, employees]);

  const assignedApprover = directSupervisor || hrApprover;

  const activeEmployee = (employeeFullDetails && employeeFullDetails.id === selectedEmployeeId)
    ? employeeFullDetails
    : selectedEmployee;

  const supervisorDisplayName = directSupervisor
    ? (directSupervisor.display_name || `${directSupervisor.first_name} ${directSupervisor.last_name}`)
    : (activeEmployee?.line_manager || undefined);

  const headOfDepartmentDisplayName = (activeEmployee as any)?.head_of_department || undefined;

  // Direct fetch for live attendance record from Supabase for selected employee & date
  const [liveRecord, setLiveRecord] = useState<AttendanceRecord | null>(null);

  useEffect(() => {
    if (!selectedEmployeeId || !browseCurrentDate) {
      setLiveRecord(null);
      return;
    }

    let isMounted = true;
    (async () => {
      try {
        const data = await api.get<AttendanceRecord | null>(
          `/attendance/time-log?employeeId=${selectedEmployeeId}&date=${browseCurrentDate}`
        ).catch(() => null);

        if (!isMounted) return;
        setLiveRecord(data || null);
      } catch {
        if (!isMounted) return;
        setLiveRecord(null);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [selectedEmployeeId, browseCurrentDate]);

  const matchesEmployeeFilters = useCallback(
    (emp: Employee | undefined | null) => {
      if (!emp) return false;
      if (!hasActiveBrowseFilters) return true;

      if (browseFilters.branch) {
        const branchIds = browseFilters.branch.split(",").map((s) => s.trim().toLowerCase());
        const empBranchId = (emp.branch_id || emp.branches?.id || "").toLowerCase();
        const empBranchName = (emp.branches?.name || "").toLowerCase();
        const matchesBranch = branchIds.some(
          (b) => b === empBranchId || b === empBranchName,
        );
        if (!matchesBranch) return false;
      }

      if (browseFilters.workLocation && browseFilters.workLocation !== "all") {
        const locIds = browseFilters.workLocation.split(",").map((s) => s.trim().toLowerCase());
        const empLocId = (emp.default_work_location_id || (emp as any).work_location_id || (emp as any).work_locations?.id || "").toLowerCase();
        const empLocName = ((emp as any).work_locations?.name || emp.site || "").toLowerCase();
        const matchesLoc = locIds.some((l) => l === empLocId || l === empLocName);
        if (!matchesLoc) return false;
      }

      if (browseFilters.division && browseFilters.division !== "all") {
        const divs = browseFilters.division.split(",").map((s) => s.trim().toLowerCase());
        const empDiv = (emp.division || "").toLowerCase();
        if (!divs.includes(empDiv)) return false;
      }

      if (browseFilters.department && browseFilters.department !== "all") {
        const depts = browseFilters.department.split(",").map((s) => s.trim().toLowerCase());
        const empDept = (emp.department || "").toLowerCase();
        if (!depts.includes(empDept)) return false;
      }

      if (browseFilters.role && browseFilters.role !== "all") {
        const roles = browseFilters.role.split(",").map((s) => s.trim().toLowerCase());
        const empRole = (emp.position || emp.role || "").toLowerCase();
        if (!roles.includes(empRole)) return false;
      }

      if (browseFilters.employmentType && browseFilters.employmentType !== "all") {
        const types = browseFilters.employmentType.split(",").map((s) => s.trim().toLowerCase());
        const empType = (emp.employment_type || emp.contract_type || "").toLowerCase();
        if (!types.includes(empType)) return false;
      }

      if (browseFilters.employeeLevel) {
        const levels = browseFilters.employeeLevel.split(",").map((s) => s.trim().toLowerCase());
        const empLevel = ((emp as any).level || (emp as any).employee_level || "").toLowerCase();
        if (!levels.includes(empLevel)) return false;
      }

      return true;
    },
    [hasActiveBrowseFilters, browseFilters],
  );

  const candidateEmployees = useMemo(() => {
    if (isSelfRequest) {
      if (!currentEmployee) return [];
      return matchesEmployeeFilters(currentEmployee) ? [currentEmployee] : [];
    }

    if (hasActiveBrowseFilters) {
      return employees.filter((emp) => matchesEmployeeFilters(emp));
    }

    if (selectedEmployee) {
      return [selectedEmployee];
    }

    return employees;
  }, [isSelfRequest, currentEmployee, selectedEmployee, employees, hasActiveBrowseFilters, matchesEmployeeFilters]);

  // Candidate attendance logs for Browse modal (Filtered by Day & Multi-category filters)
  const employeeAttendanceLogs = useMemo(() => {
    if (candidateEmployees.length === 0) return [];

    const dateStr = browseCurrentDate;
    const logs: Array<AttendanceRecord & { shift_info?: any }> = [];

    candidateEmployees.forEach((emp) => {
      let match = allRecords.find(
        (r) =>
          r.employee_id === emp.id &&
          (r.date === dateStr || (r.date || "").slice(0, 10) === dateStr),
      );

      if (
        !match &&
        liveRecord &&
        liveRecord.employee_id === emp.id &&
        (liveRecord.date === dateStr || (liveRecord.date || "").slice(0, 10) === dateStr)
      ) {
        match = liveRecord;
      }

      const shiftInfo = getShiftDetailsForDate(dateStr);

      if (match) {
        logs.push({
          ...match,
          employees: match.employees || emp,
          shift_name: match.shift_name || shiftInfo.title,
          shift_info: shiftInfo,
        });
      } else {
        logs.push({
          id: `log-${emp.id}-${dateStr}`,
          employee_id: emp.id,
          date: dateStr,
          clock_in: null,
          clock_out: null,
          shift_name: shiftInfo.title,
          status: "absent",
          total_hours: shiftInfo.hours,
          employees: emp,
          shift_info: shiftInfo,
        } as any);
      }
    });

    if (browseSearchQuery.trim()) {
      const q = browseSearchQuery.toLowerCase();
      return logs.filter((r) => {
        const emp = r.employees;
        const empName = emp ? `${emp.first_name || ""} ${emp.last_name || ""}`.toLowerCase() : "";
        const empCode = (emp?.employee_code || "").toLowerCase();
        return (
          r.date.includes(q) ||
          (r.shift_name || "").toLowerCase().includes(q) ||
          empName.includes(q) ||
          empCode.includes(q)
        );
      });
    }

    return logs;
  }, [candidateEmployees, allRecords, liveRecord, browseCurrentDate, browseSearchQuery]);

  // Select/Unselect All in Browse Modal
  const isAllBrowseSelected = useMemo(() => {
    if (employeeAttendanceLogs.length === 0) return false;
    return employeeAttendanceLogs.every((l) => browseSelectedIds[l.id.toString()]);
  }, [employeeAttendanceLogs, browseSelectedIds]);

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

  // Add selected records from Browse Modal into the TIME REQUEST INFO table
  const handleConfirmBrowseSelection = () => {
    const newItems: TimeRequestRowItem[] = [];
    let updatedEmployee: Employee | null = null;

    Object.keys(browseSelectedIds).forEach((recId) => {
      if (!browseSelectedIds[recId]) return;
      const rec = employeeAttendanceLogs.find((r) => r.id.toString() === recId);
      if (!rec) return;

      if (!updatedEmployee && rec.employees && rec.employee_id !== selectedEmployeeId) {
        updatedEmployee = rec.employees;
      }

      if (rows.some((existing) => existing.date === rec.date)) return;

      const origIn = formatClockTimeString(rec.clock_in);
      const origOut = formatClockTimeString(rec.clock_out);

      const shiftInfo = (rec as any).shift_info || getShiftDetailsForDate(rec.date);

      newItems.push({
        id: `row-${rec.date}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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
      setSelectedEmployeeId((updatedEmployee as Employee).id);
    }

    if (newItems.length > 0) {
      setRows((prev) => [...prev, ...newItems]);
      toast("Records Added", `Added ${newItems.length} attendance date(s) to adjustment list.`, "success");
    }

    setBrowseModalOpen(false);
    setBrowseSelectedIds({});
  };

  // Add custom date manually if no punch log exists
  const handleAddCustomDate = () => {
    if (!customDateInput) return;
    if (rows.some((r) => r.date === customDateInput)) {
      toast("Duplicate Date", "This date is already added to the list.", "warning");
      return;
    }

    const shiftInfo = getShiftDetailsForDate(customDateInput);

    setRows((prev) => [
      ...prev,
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
    toast("Custom Date Added", `Date ${customDateInput} added to adjustment list.`, "success");
  };

  const handleRemoveRow = (rowId: string) => {
    setRows((prev) => prev.filter((r) => r.id !== rowId));
  };

  const handleUpdateRowTime = (rowId: string, field: "newClockIn" | "newClockOut" | "remark", val: string) => {
    setRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, [field]: val } : r)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!canCreateTimeRequest) {
      toast("Access Denied", "Employees cannot create Time Requests. Please contact HR.", "error");
      return;
    }

    if (!selectedEmployeeId || !selectedEmployee) {
      toast("Validation Error", isSelfRequest ? "No employee profile is linked to your account. Please contact HR." : "Please select an employee.", "error");
      return;
    }

    if (rows.length === 0) {
      toast("Validation Error", "Please add at least one date in Time Request Info via 'Browse'.", "error");
      return;
    }

    const assignedApproverId = assignedApprover?.id;
    if (!assignedApproverId) {
      toast("Approver Required", "No supervisor or approver found for this employee.", "error");
      return;
    }

    if (assignedApproverId === selectedEmployeeId) {
      toast("Invalid Approver", "Target employee strictly cannot approve their own time request.", "error");
      return;
    }

    setSubmitting(true);
    try {
      let attachmentUrl: string | null = null;
      let attachmentName: string | null = null;

      if (selectedFile) {
        attachmentName = selectedFile.name;
        try {
          const uploaded = await uploadFileToS3(selectedFile, "time-requests");
          attachmentUrl = uploaded.url;
        } catch (uploadErr) {
          console.warn("Attachment upload notice:", uploadErr);
        }
      }

      for (const item of rows) {
        const rowRemarkText = item.remark.trim()
          ? `${generalRemark.trim()} (${item.remark.trim()})`.trim()
          : generalRemark.trim() || (isSelfRequest ? "Attendance adjustment requested by employee" : "Manual adjustment requested by HR");

        await createTimeRequest(
          {
            employee_id: selectedEmployeeId,
            branch_id: selectedEmployee?.branch_id || null,
            approver_id: assignedApproverId,
            date: item.date,
            request_type: "both",
            requested_time_in: item.newClockIn ? `${item.newClockIn}:00` : null,
            requested_time_out: item.newClockOut ? `${item.newClockOut}:00` : null,
            reason: rowRemarkText,
            remark: item.remark.trim() || null,
            attachment_url: attachmentUrl,
            attachment_name: attachmentName,
            created_by: currentUserId || null,
          },
          actorName,
          actorRole
        );
      }

      toast(
        "Time Request Created",
        `Created ${rows.length} time adjustment request(s) queued for confirmation.`,
        "success"
      );
      onSuccess();
    } catch (err: any) {
      toast("Submission Failed", err.message || "Failed to create time requests.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  if (!canCreateTimeRequest) return null;

  return (
    <div className="w-full space-y-6 pb-12 font-sans">
      {/* Top Header Bar - Matches Corarl HR Screenshot */}
      <div className="flex items-center justify-between gap-4 pb-2">
        <h1 className="text-xl sm:text-2xl font-bold text-gray-800 dark:text-slate-100 tracking-tight">
          {isSelfRequest ? "Create Time Request" : "Create Time Request For"}
        </h1>

        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-white dark:bg-slate-800 hover:bg-gray-50 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-200 border border-gray-200 dark:border-slate-700 rounded-lg text-xs font-semibold transition-all cursor-pointer shadow-2xs"
        >
          <i className="ri-arrow-left-line text-sm" />
          <span>Back</span>
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className={`space-y-6 ${hasEntered ? "" : "time-request-page-enter"}`}
        onAnimationEnd={(event) => {
          if (event.target === event.currentTarget && event.animationName === "timeRequestPageEnter") setHasEntered(true);
        }}
      >
        {/* Main Card Container */}
        <div className="bg-white dark:bg-slate-900 border border-gray-200/80 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-xs space-y-8">
          {/* SECTION 1: EMPLOYEE INFO (Screenshots 1 & 2) */}
          <div>
            <h2 className="text-sm font-bold text-[#0077b6] dark:text-sky-400 uppercase tracking-wider mb-4">
              EMPLOYEE INFO
            </h2>

            {!isSelfRequest && <div className="max-w-2xl">
              <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-3">
                <label className="text-xs font-semibold text-gray-700 dark:text-slate-300">
                  Employee Name <span className="text-rose-500 font-bold">*</span>
                </label>

                {/* Combobox with Corarl HR Screenshot 1 Styling */}
                <div className="sm:col-span-3 relative" ref={dropdownRef}>
                  {selectedEmployee ? (
                    // Selected state: Shows name with blue 'x' and down caret (Screenshot 2)
                    <div className="flex items-center justify-between w-full px-3.5 py-2 bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-lg text-xs font-medium text-gray-800 dark:text-slate-100 shadow-2xs">
                      <span className="font-semibold text-gray-900 dark:text-slate-100">
                        {selectedEmployee.first_name} {selectedEmployee.last_name}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedEmployeeId("");
                            setEmployeeSearchQuery("");
                            setIsEmployeeDropdownOpen(true);
                          }}
                          className="text-[#0077b6] hover:text-[#005a8c] p-0.5 cursor-pointer font-bold"
                          title="Clear and reselect"
                        >
                          <i className="ri-close-line text-sm font-bold" />
                        </button>
                        <i className="ri-arrow-down-s-fill text-xs text-[#0077b6]" />
                      </div>
                    </div>
                  ) : (
                    // Searchable input (Screenshot 1)
                    <div className="relative">
                      <input
                        type="text"
                        value={employeeSearchQuery}
                        onChange={(e) => {
                          setEmployeeSearchQuery(e.target.value);
                          setIsEmployeeDropdownOpen(true);
                        }}
                        onFocus={() => setIsEmployeeDropdownOpen(true)}
                        placeholder="Search..."
                        className="w-full pl-3 pr-8 py-2 bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-lg text-xs text-gray-800 dark:text-slate-100 placeholder:text-gray-400 focus:outline-none focus:border-[#0077b6]"
                      />
                      <i className="ri-arrow-down-s-line absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                    </div>
                  )}

                  {/* Dropdown Menu - Corarl HR Screenshot 1 */}
                  {isEmployeeDropdownOpen && !selectedEmployee && (
                    <div className="absolute left-0 right-0 top-full mt-1 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-lg shadow-xl max-h-60 overflow-y-auto z-50">
                      {filteredEmployees.length === 0 ? (
                        <div className="px-4 py-3 text-xs text-gray-400">No employees found.</div>
                      ) : (
                        filteredEmployees.map((emp, i) => {
                          const isHighlighted = i === highlightedIndex;
                          const code = emp.employee_code || "Code N/A";
                          const designation = emp.role || (emp as any).position || "Staff";

                          return (
                            <div
                              key={emp.id}
                              onMouseEnter={() => setHighlightedIndex(i)}
                              onClick={() => {
                                setSelectedEmployeeId(emp.id);
                                setIsEmployeeDropdownOpen(false);
                              }}
                              className={`px-3.5 py-2 cursor-pointer transition-colors border-b border-gray-50 dark:border-slate-800/60 last:border-0 ${
                                isHighlighted
                                  ? "bg-[#0077b6] text-white"
                                  : "hover:bg-slate-50 dark:hover:bg-slate-800 text-gray-800 dark:text-slate-200"
                              }`}
                            >
                              <p className={`text-xs font-bold leading-tight ${isHighlighted ? "text-white" : "text-gray-900 dark:text-slate-100"}`}>
                                {emp.first_name} {emp.last_name}
                              </p>
                              <p className={`text-[11px] mt-0.5 leading-tight ${isHighlighted ? "text-white/80" : "text-gray-400 dark:text-slate-500"}`}>
                                {code} {designation}
                              </p>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>}

            {isSelfRequest && !selectedEmployee && (
              <p role="status" className="rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 p-4 text-sm text-gray-600 dark:text-slate-300">
                No employee profile is linked to your account. Please contact HR to link your profile before creating a Time Request.
              </p>
            )}

            {/* Profile Summary Card - matching Leave format */}
            {activeEmployee && (
              <div className="mt-5 animate-in fade-in duration-150">
                <LeaveEmployeeDetailsCard
                  selectedEmployee={activeEmployee as any}
                  supervisorName={supervisorDisplayName}
                  headOfDepartmentName={headOfDepartmentDisplayName}
                />
              </div>
            )}
          </div>

          {/* Horizontal Section Divider */}
          <hr className="border-t border-gray-200 dark:border-slate-800" />

          {/* SECTION 2: TIME REQUEST INFO (Screenshot 2 & 3) */}
          <div>
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="text-sm font-bold text-[#0077b6] dark:text-sky-400 uppercase tracking-wider">
                TIME REQUEST INFO
              </h2>

              {/* Browse Button - Corarl HR Screenshot 2 & 3 */}
              <button
                type="button"
                disabled={!selectedEmployeeId || !selectedEmployee}
                onClick={() => {
                  if (!selectedEmployeeId) {
                    toast("Select Employee", "Please select an employee first before browsing logs.", "warning");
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
                }}
                title={!selectedEmployeeId || !selectedEmployee ? "Please select an employee first" : "Browse attendance logs"}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-all shadow-2xs ${
                  !selectedEmployeeId || !selectedEmployee
                    ? "opacity-50 cursor-not-allowed text-gray-400 dark:text-slate-500 border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-800/40"
                    : "text-[#0077b6] dark:text-sky-400 border-[#0077b6]/30 dark:border-sky-500/30 hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer"
                }`}
              >
                <i className="ri-add-circle-line text-sm" />
                <span>Browse</span>
              </button>
            </div>

            {/* Table Container */}
            <div className="border border-gray-200 dark:border-slate-800 rounded-xl overflow-hidden mb-4">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-slate-800 bg-gray-50/70 dark:bg-slate-800/60 text-[11px] font-semibold text-gray-600 dark:text-slate-300">
                      <th className="py-2.5 px-3 text-center w-12">No.</th>
                      <th className="py-2.5 px-4 w-36">Date</th>
                      <th className="py-2.5 px-4">Schedules</th>
                      <th className="py-2.5 px-4">Original Clock In-Out</th>
                      <th className="py-2.5 px-4 w-52">New Clock In-Out</th>
                      <th className="py-2.5 px-4">Remark</th>
                      <th className="py-2.5 px-3 text-center w-12">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
                    {rows.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-xs text-gray-400 dark:text-slate-500">
                          <i className="ri-inbox-line text-2xl mb-1 block opacity-50" />
                          <span>No records found</span>
                        </td>
                      </tr>
                    ) : (
                      rows.map((r, idx) => {
                        const { dmy, day } = formatDMY(r.date);
                        return (
                          <tr key={r.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                            <td className="py-3 px-3 text-center font-bold text-gray-400">
                              {idx + 1}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span className="font-bold text-gray-800 dark:text-slate-200">{dmy}</span>
                              <span className="ml-1.5 px-1.5 py-0.2 rounded text-[10px] bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-400">
                                {day}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-gray-600 dark:text-slate-400 text-xs">
                              {r.schedule}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap font-medium text-gray-700 dark:text-slate-300">
                              {r.originalClockIn !== "N/A" || r.originalClockOut !== "N/A" ? (
                                <span>{r.originalClockIn} - {r.originalClockOut}</span>
                              ) : (
                                <span className="text-gray-400 italic">No punch logged</span>
                              )}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="time"
                                  value={r.newClockIn}
                                  onChange={(e) => handleUpdateRowTime(r.id, "newClockIn", e.target.value)}
                                  className="w-20 px-2 py-1 bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-md text-xs font-semibold text-gray-800 dark:text-slate-100 focus:outline-none focus:border-[#0077b6]"
                                />
                                <span className="text-gray-400">-</span>
                                <input
                                  type="time"
                                  value={r.newClockOut}
                                  onChange={(e) => handleUpdateRowTime(r.id, "newClockOut", e.target.value)}
                                  className="w-20 px-2 py-1 bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-md text-xs font-semibold text-gray-800 dark:text-slate-100 focus:outline-none focus:border-[#0077b6]"
                                />
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <input
                                type="text"
                                value={r.remark}
                                onChange={(e) => handleUpdateRowTime(r.id, "remark", e.target.value)}
                                placeholder="Adjustment reason..."
                                className="w-full px-2.5 py-1 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-md text-xs text-gray-800 dark:text-slate-200 placeholder:text-gray-400 focus:outline-none"
                              />
                            </td>
                            <td className="py-3 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => handleRemoveRow(r.id)}
                                className="p-1 text-gray-400 hover:text-rose-600 transition-colors cursor-pointer"
                                title="Remove row"
                              >
                                <i className="ri-delete-bin-line text-sm" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* General Remark Textarea */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-start">
              <label className="text-xs font-semibold text-gray-700 dark:text-slate-300 pt-2">
                Remark
              </label>
              <div className="sm:col-span-3">
                <textarea
                  rows={3}
                  value={generalRemark}
                  onChange={(e) => setGeneralRemark(e.target.value)}
                  placeholder="Remark"
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs text-gray-800 dark:text-slate-100 placeholder:text-gray-400 focus:outline-none focus:border-[#0077b6]"
                />
              </div>
            </div>
          </div>

          {/* Horizontal Section Divider */}
          <hr className="border-t border-gray-200 dark:border-slate-800" />

          {/* SECTION 3: APPROVERS INFO (Corarl HR Step 1 Layout) */}
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-[#0077b6] dark:text-sky-400 uppercase tracking-wider">
              APPROVERS INFO
            </h2>

            {loadingApprovers ? (
              <div className="py-6 text-center text-xs text-gray-400">
                <div className="w-4 h-4 border-2 border-[#5b9bd5] border-t-transparent rounded-full animate-spin mx-auto mb-1" />
                <span>Loading approver...</span>
              </div>
            ) : assignedApprover ? (
              <div>
                {/* Step 1 Banner (Corarl HR Screenshot 2) */}
                <div className="bg-[#5b9bd5] text-white font-semibold text-xs py-1.5 px-4 rounded-t-lg text-center">
                  Step 1
                </div>

                {/* Approvers Card Body */}
                <div className="border border-t-0 border-gray-200 dark:border-slate-800 rounded-b-lg p-4 sm:p-5 bg-white dark:bg-slate-900">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full overflow-hidden bg-gray-100 border border-gray-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                      {assignedApprover.avatar_url ? (
                        <img
                          src={assignedApprover.avatar_url}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="font-bold text-[#253C7D]">{assignedApprover.first_name?.[0] || "A"}</span>
                      )}
                    </div>
                    <div>
                      <p className="text-xs font-bold text-gray-900 dark:text-slate-100">
                        {assignedApprover.first_name} {assignedApprover.last_name}
                      </p>
                      <p className="text-[11px] text-gray-400 dark:text-slate-500 mt-0.5">
                        {assignedApprover.role || assignedApprover.position || "Approver"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-gray-400 dark:text-slate-500 font-medium">
                No Approver
              </div>
            )}
          </div>

          {/* Horizontal Section Divider */}
          <hr className="border-t border-gray-200 dark:border-slate-800" />

          {/* SECTION 4: ATTACHMENT INFO */}
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-[#0077b6] dark:text-sky-400 uppercase tracking-wider">
              ATTACHMENT INFO
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
              <label className="text-xs font-semibold text-gray-700 dark:text-slate-300">
                Attachment
              </label>
              <div className="sm:col-span-3">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      setSelectedFile(e.target.files[0]);
                    }
                  }}
                  className="hidden"
                />

                {selectedFile ? (
                  <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs">
                    <div className="flex items-center gap-2 text-gray-800 dark:text-slate-200 font-medium truncate">
                      <i className="ri-file-text-line text-[#253C7D] text-base" />
                      <span className="truncate">{selectedFile.name}</span>
                      <span className="text-[10px] text-gray-400">
                        ({(selectedFile.size / 1024).toFixed(1)} KB)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedFile(null)}
                      className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                    >
                      <i className="ri-close-line text-sm" />
                    </button>
                  </div>
                ) : (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onDragEnter={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                        setSelectedFile(e.dataTransfer.files[0]);
                      }
                    }}
                    className="border-2 border-dashed border-gray-200 dark:border-slate-700 hover:border-[#0077b6] dark:hover:border-sky-500 rounded-xl p-5 text-center cursor-pointer transition-colors bg-gray-50/50 dark:bg-slate-800/40"
                  >
                    <p className="text-xs text-gray-500 dark:text-slate-400 flex items-center justify-center gap-1.5">
                      <i className="ri-upload-cloud-line text-base text-gray-400" />
                      <span>Drop file here or <strong className="text-[#0077b6] dark:text-sky-400 underline">Browse</strong></span>
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Horizontal Section Divider */}
          <hr className="border-t border-gray-200 dark:border-slate-800" />

          {/* Footer Buttons */}
          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={submitting || loadingApprovers || !selectedEmployee}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0077b6] hover:bg-[#005a8c] text-white rounded text-xs font-semibold transition-all shadow-2xs cursor-pointer disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <i className="ri-save-line text-xs" />
                  <span>Save</span>
                  <i className="ri-arrow-down-s-line text-xs ml-0.5" />
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-gray-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-300 border border-gray-300 dark:border-slate-700 rounded text-xs font-semibold transition-colors cursor-pointer shadow-2xs"
            >
              <i className="ri-close-line text-xs" />
              <span>Discard</span>
            </button>
          </div>
        </div>
      </form>

      {/* BROWSE ATTENDANCE LOG MODAL (Corarl HR Screenshot 3) */}
      {browseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl shadow-2xl max-w-4xl w-full p-6 space-y-4">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-slate-800">
              <h3 className="text-base font-bold text-gray-900 dark:text-slate-100">
                Browse attendance log
              </h3>
              <button
                type="button"
                onClick={() => setBrowseModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 p-1 cursor-pointer"
              >
                <i className="ri-close-line text-xl" />
              </button>
            </div>

            {/* Filter Bar (Attached Search Bar + Date Range + Filter Button from Screenshot 3) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {/* Left: Attached Search */}
              <div className="flex items-center">
                <input
                  type="text"
                  value={browseSearchQuery}
                  onChange={(e) => setBrowseSearchQuery(e.target.value)}
                  placeholder="Search..."
                  className="w-52 sm:w-64 px-3 py-1.5 bg-white dark:bg-slate-800 border border-r-0 border-gray-300 dark:border-slate-700 rounded-l-lg text-xs text-gray-800 dark:text-slate-100 placeholder:text-gray-400 focus:outline-none focus:border-[#0077b6]"
                />
                <button
                  type="button"
                  className="px-3 py-1.5 bg-[#0077b6] hover:bg-[#005a8c] text-white rounded-r-lg text-xs flex items-center justify-center cursor-pointer transition-colors"
                >
                  <i className="ri-search-line text-sm" />
                </button>
              </div>

              {/* Right: Date Range with Arrows & Filter Button (Corarl HR "Show by Day") */}
              <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                <div className="flex items-center border border-gray-200 dark:border-slate-700 rounded-lg overflow-hidden bg-white dark:bg-slate-800 text-xs shadow-2xs">
                  <button
                    type="button"
                    onClick={handlePrevDay}
                    className="px-2 py-1.5 hover:bg-gray-100 dark:hover:bg-slate-700 text-gray-600 dark:text-slate-300 border-r border-gray-200 dark:border-slate-700 cursor-pointer"
                    title="Previous day"
                  >
                    <i className="ri-arrow-left-s-line text-sm" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (datePickerInputRef.current) {
                        if ("showPicker" in HTMLInputElement.prototype) {
                          (datePickerInputRef.current as any).showPicker();
                        } else {
                          datePickerInputRef.current.focus();
                        }
                      }
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-gray-700 dark:text-slate-200 font-medium hover:bg-gray-50 dark:hover:bg-slate-700/60 cursor-pointer"
                    title="Click to select specific day"
                  >
                    <i className="ri-calendar-line text-[#0077b6] dark:text-sky-400" />
                    <span>{browseDateLabel}</span>
                  </button>
                  <input
                    type="date"
                    ref={datePickerInputRef}
                    value={browseCurrentDate}
                    onChange={(e) => {
                      if (e.target.value) setBrowseCurrentDate(e.target.value);
                    }}
                    className="sr-only"
                  />
                  <button
                    type="button"
                    onClick={handleNextDay}
                    className="px-2 py-1.5 hover:bg-gray-100 dark:hover:bg-slate-700 text-gray-600 dark:text-slate-300 border-l border-gray-200 dark:border-slate-700 cursor-pointer"
                    title="Next day"
                  >
                    <i className="ri-arrow-right-s-line text-sm" />
                  </button>
                </div>

                <FilterFlyoutMenu
                  filterBranch={browseFilters.branch}
                  setFilterBranch={(branch) => setBrowseFilters((prev) => ({ ...prev, branch }))}
                  filterWorkLocation={browseFilters.workLocation}
                  setFilterWorkLocation={(workLocation) => setBrowseFilters((prev) => ({ ...prev, workLocation }))}
                  filterDivision={browseFilters.division}
                  setFilterDivision={(division) => setBrowseFilters((prev) => ({ ...prev, division }))}
                  filterDepartment={browseFilters.department}
                  setFilterDepartment={(department) => setBrowseFilters((prev) => ({ ...prev, department }))}
                  filterRole={browseFilters.role}
                  setFilterRole={(role) => setBrowseFilters((prev) => ({ ...prev, role }))}
                  filterEmploymentType={browseFilters.employmentType}
                  setFilterEmploymentType={(employmentType) => setBrowseFilters((prev) => ({ ...prev, employmentType }))}
                  filterEmployeeLevel={browseFilters.employeeLevel}
                  setFilterEmployeeLevel={(employeeLevel) => setBrowseFilters((prev) => ({ ...prev, employeeLevel }))}
                  branches={branches}
                  workLocations={workLocations}
                  divisions={divisions}
                  depts={departments}
                  positions={positions}
                  employeeTypes={employeeTypes}
                  employeeLevels={employeeLevels}
                />

                {hasActiveBrowseFilters && (
                  <button
                    type="button"
                    onClick={() =>
                      setBrowseFilters({
                        branch: "",
                        workLocation: "all",
                        division: "all",
                        department: "all",
                        role: "all",
                        employmentType: "all",
                        employeeLevel: "",
                      })
                    }
                    className="px-2.5 py-1 rounded-full border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-50 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 text-xs font-medium transition-colors cursor-pointer flex items-center gap-1 shadow-2xs"
                    title="Reset filters"
                  >
                    <i className="ri-refresh-line text-xs" />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </div>

            {/* Attendance Log Table (Screenshot 3 & Screenshot 4) */}
            <div className="border border-gray-200 dark:border-slate-800 rounded-xl overflow-hidden max-h-96 overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-gray-50 dark:bg-slate-800 border-b border-gray-200 dark:border-slate-700">
                  <tr className="text-[11px] font-semibold text-gray-600 dark:text-slate-300">
                    <th className="py-2.5 px-3 text-center w-10">
                      <input
                        type="checkbox"
                        checked={isAllBrowseSelected}
                        onChange={handleToggleSelectAllBrowse}
                        className="rounded text-[#0077b6] focus:ring-[#0077b6]"
                      />
                    </th>
                    <th className="py-2.5 px-3 text-center w-12">No.</th>
                    <th className="py-2.5 px-4 w-32">
                      <div className="flex items-center gap-1">
                        <span>Date</span>
                        <i className="ri-arrow-up-down-line text-[10px] text-gray-400" />
                      </div>
                    </th>
                    <th className="py-2.5 px-4 w-44">
                      <div className="flex items-center gap-1">
                        <span>Employee</span>
                        <i className="ri-arrow-up-down-line text-[10px] text-gray-400" />
                      </div>
                    </th>
                    <th className="py-2.5 px-4">
                      <div className="flex items-center gap-1">
                        <span>Schedules</span>
                        <i className="ri-arrow-up-down-line text-[10px] text-gray-400" />
                      </div>
                    </th>
                    <th className="py-2.5 px-4 w-36">
                      <div className="flex items-center gap-1">
                        <span>Clock In-Out</span>
                        <i className="ri-arrow-up-down-line text-[10px] text-gray-400" />
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
                  {employeeAttendanceLogs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-xs text-gray-400">
                        No attendance logs found for this date.
                      </td>
                    </tr>
                  ) : (
                    employeeAttendanceLogs.map((log, idx) => {
                      const d = new Date(log.date + "T00:00:00");
                      const formattedDateStr = d.toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      });
                      const dayOfWeekStr = d.toLocaleDateString("en-US", { weekday: "short" });
                      const isChecked = Boolean(browseSelectedIds[log.id.toString()]);
                      const emp = (log.employees as Employee) || selectedEmployee;
                      const shiftInfo = getShiftDetailsForDate(log.date);

                      return (
                        <tr
                          key={log.id}
                          onClick={() =>
                            setBrowseSelectedIds((prev) => ({
                              ...prev,
                              [log.id.toString()]: !prev[log.id.toString()],
                            }))
                          }
                          className={`cursor-pointer transition-colors ${
                            isChecked
                              ? "bg-blue-50/70 dark:bg-blue-950/40"
                              : "hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                          }`}
                        >
                          <td className="py-3 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => {
                                e.stopPropagation();
                                setBrowseSelectedIds((prev) => ({
                                  ...prev,
                                  [log.id.toString()]: e.target.checked,
                                }));
                              }}
                              className="rounded text-[#0077b6] focus:ring-[#0077b6]"
                            />
                          </td>

                          <td className="py-3 px-3 text-center font-bold text-gray-400">
                            {idx + 1}
                          </td>

                          <td className="py-3 px-4 whitespace-nowrap">
                            <p className="font-bold text-gray-800 dark:text-slate-200">
                              {formattedDateStr}
                            </p>
                            <span className="inline-block mt-0.5 px-1.5 py-0.2 rounded text-[10px] font-medium bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-400 border border-gray-200 dark:border-slate-700">
                              {dayOfWeekStr}
                            </span>
                          </td>

                          {/* Employee Column (Avatar + Name + Code) */}
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              {emp?.avatar_url ? (
                                <img src={emp.avatar_url} alt="" className="w-7 h-7 rounded-full object-cover" />
                              ) : (
                                <div className="w-7 h-7 rounded-full bg-[#0077b6]/10 text-[#0077b6] flex items-center justify-center font-bold text-[10px]">
                                  {(emp?.first_name?.[0] || "E").toUpperCase()}
                                </div>
                              )}
                              <div>
                                <p className="font-bold text-gray-800 dark:text-slate-100 leading-tight">
                                  {emp?.first_name} {emp?.last_name}
                                </p>
                                <p className="text-[10px] text-gray-400 leading-tight">{emp?.employee_code}</p>
                              </div>
                            </div>
                          </td>

                          {/* Schedules Column (Shift Name + Pills from Screenshot 3 & 4) */}
                          <td className="py-3 px-4">
                            <p className="font-medium text-gray-800 dark:text-slate-200 text-xs mb-1">
                              {shiftInfo.title}
                            </p>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {shiftInfo.badges.map((b, bIdx) => (
                                <span
                                  key={bIdx}
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${b.color} text-white`}
                                >
                                  {b.label}
                                </span>
                              ))}
                            </div>
                          </td>

                          {/* Clock In-Out Column */}
                          <td className="py-3 px-4 whitespace-nowrap text-xs font-semibold text-gray-700 dark:text-slate-300">
                            <p>
                              {log.clock_in || log.clock_out
                                ? `${formatClockTimeString(log.clock_in)} - ${formatClockTimeString(log.clock_out)}`
                                : "N/A - N/A"}
                            </p>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Custom Date Quick Add */}
            <div className="flex items-center justify-between gap-3 pt-2 text-xs text-gray-600 dark:text-slate-400 flex-wrap">
              <div className="flex items-center gap-2">
                <span>Or add missing punch date:</span>
                <input
                  type="date"
                  value={customDateInput}
                  onChange={(e) => setCustomDateInput(e.target.value)}
                  className="px-2 py-1 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddCustomDate}
                  className="px-3 py-1 bg-gray-100 hover:bg-gray-200 dark:bg-slate-700 text-gray-800 dark:text-slate-200 rounded text-xs font-semibold cursor-pointer"
                >
                  Add Custom Date
                </button>
              </div>

              {/* Modal Action Buttons (Screenshot 3) */}
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={handleConfirmBrowseSelection}
                  className="px-5 py-2 bg-[#0077b6] hover:bg-[#005a8c] text-white rounded-lg text-xs font-bold cursor-pointer transition-colors shadow-xs"
                >
                  Select
                </button>

                <button
                  type="button"
                  onClick={() => setBrowseModalOpen(false)}
                  className="px-5 py-2 bg-white dark:bg-slate-800 hover:bg-gray-50 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-200 border border-gray-200 dark:border-slate-700 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
                >
                  Discard
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

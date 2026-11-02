import React, { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { useMyEmployee } from "@/hooks/useMyEmployee";
import { usePermissions } from "@/hooks/usePermissions";
import { supabase } from "@/lib/supabase";
import { toast } from "@/components/Toast";

import { DEFAULT_MISSION_TYPES, type MissionTypeOption } from "./types";
import { submitMissionTask } from "@/features/time-attendance/attendance/components/schedule-matrix/missionTaskSubmit";
import type { FullEmployee } from "@/features/time-attendance/attendance/components/schedule-matrix/CellLeaveEmployeeCard";
import { LeaveEmployeeDetailsCard } from "@/features/time-attendance/leave/components/form/LeaveEmployeeDetailsCard";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";
import { TimeSegmentInput } from "@/components/common/TimeSegmentInput";
import { fetchMissionTypes } from "./services/missionService";
import { api } from "@/shared/lib/apiClient";

function getApproverInitials(name?: string) {
  if (!name || name === "—") return "AP";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  return (name[0] || "A").toUpperCase();
}

const STORAGE_KEY = "hrm_custom_mission_types";

function formatDateToInput(d: Date | string): string {
  if (!d) return "";
  const dateObj = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(dateObj.getTime())) return "";
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const day = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatDateDisplay(dStr: string): string {
  if (!dStr) return "—";
  const [y, m, d] = dStr.split("-");
  if (!y || !m || !d) return dStr;
  return `${d}/${m}/${y}`;
}

export default function CreateMissionPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { employee: myEmployee } = useMyEmployee();
  const { isLineManager, isAdmin, isSuperAdmin } = usePermissions();

  const mode = searchParams.get("mode") || "create"; // "self" | "for_employee" | "create"
  const isSelfMode = mode === "self";
  const isWorkingOutside = searchParams.get("type") === "working-outside";

  const pageTitle = useMemo(() => {
    if (isWorkingOutside) return "Create Working Outside";
    if (mode === "self") return "Mission Request";
    if (mode === "for_employee") return "Mission Request For";
    return "Create Mission";
  }, [isWorkingOutside, mode]);

  const [employees, setEmployees] = useState<FullEmployee[]>([]);
  const [supervisorsMap, setSupervisorsMap] = useState<Record<string, string>>({});
  const [loadingEmployees, setLoadingEmployees] = useState(!isWorkingOutside);
  const [shouldLoadEmployees, setShouldLoadEmployees] = useState(!isWorkingOutside);

  // Form states
  const [selectedEmpId, setSelectedEmpId] = useState<string>("");
  const [empSearch, setEmpSearch] = useState("");
  const [isEmpDropdownOpen, setIsEmpDropdownOpen] = useState(false);
  const empDropdownRef = useRef<HTMLDivElement>(null);

  const [missionTypes, setMissionTypes] = useState<MissionTypeOption[]>(DEFAULT_MISSION_TYPES);
  const [missionType, setMissionType] = useState("Official Mission");
  const [missionFor, setMissionFor] = useState<"daily" | "hourly" | "half_day">("daily");
  const [subject, setSubject] = useState("");
  const [fromTime, setFromTime] = useState("08:00 AM");
  const [toTime, setToTime] = useState("05:00 PM");

  useEffect(() => {
    let active = true;
    fetchMissionTypes().then((types) => {
      if (active && types && types.length > 0) {
        setMissionTypes(types);
      }
    }).catch(() => { /* ignore */ });
    return () => { active = false; };
  }, []);

  const activeMissionTypes = useMemo(() => {
    return missionTypes.filter((t) => (t.status || "").toLowerCase() === "active");
  }, [missionTypes]);

  const todayStr = useMemo(() => formatDateToInput(new Date()), []);
  const [fromDate, setFromDate] = useState(todayStr);
  const [toDate, setToDate] = useState(todayStr);
  const [totalDays, setTotalDays] = useState(1);
  const [detail, setDetail] = useState("");
  const [remark, setRemark] = useState("");

  // Tabs for section 3
  const [section3Tab, setSection3Tab] = useState<"employee_on_mission" | "approver_info">("employee_on_mission");

  // Other employees on mission
  const [selectedOthers, setSelectedOthers] = useState<FullEmployee[]>([]);
  const [isAddOtherModalOpen, setIsAddOtherModalOpen] = useState(false);
  const [otherSearch, setOtherSearch] = useState("");

  // Attachment
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Rate toggle
  const [showSalary, setShowSalary] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (empDropdownRef.current && !empDropdownRef.current.contains(e.target as Node)) {
        setIsEmpDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Load custom mission types
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMissionTypes(parsed);
          setMissionType(parsed[0].name);
        }
      }
    } catch {
      /* ignore */
    }
  }, []);

  // Fetch employees directory
  useEffect(() => {
    if (!shouldLoadEmployees) return;

    let active = true;
    async function load() {
      setLoadingEmployees(true);
      try {
        const { data, error } = await supabase
          .from("employees")
          .select(
            "id, first_name, last_name, display_name, full_name, employee_code, biometric_user_id, role, position, division, bu_full_name, code_bu, department, avatar_url, join_date, start_date, reports_to, line_manager, head_of_department, head_of_department_id, branch_id, status, basic_salary, contract_rate, contract_rate_currency, contract_rate_frequency, tax_method, contract_type, employment_type, site, branches(name, location), work_locations:default_work_location_id(name)"
          )
          .is("deleted_at", null)
          .order("first_name");

        if (error) throw error;
        if (data && active) {
          setEmployees(data as any[]);
          const sm: Record<string, string> = {};
          data.forEach((e: any) => {
            const name = (
              e.display_name?.trim() ||
              e.full_name?.trim() ||
              `${e.last_name || ""} ${e.first_name || ""}`
            ).trim();
            if (e.id) sm[e.id] = name;
            if (e.employee_code) sm[e.employee_code] = name;
          });
          setSupervisorsMap(sm);

          // Working Outside opens blank; select an employee from the dropdown.
          if (isWorkingOutside) {
            setSelectedEmpId("");
          } else if (isSelfMode && myEmployee?.id) {
            setSelectedEmpId(myEmployee.id);
          } else if (myEmployee?.id) {
            setSelectedEmpId(myEmployee.id);
          } else if (data.length > 0) {
            setSelectedEmpId(data[0].id);
          }
        }
      } catch (err) {
        console.warn("Failed to load employees for mission creation:", err);
      } finally {
        if (active) setLoadingEmployees(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [isSelfMode, isWorkingOutside, myEmployee?.id, shouldLoadEmployees]);

  // Selected employee data
  const selectedEmployee = useMemo(
    () => employees.find((e) => e.id === selectedEmpId) || (isSelfMode ? (myEmployee as any) : null),
    [employees, selectedEmpId, isSelfMode, myEmployee]
  );

  const selectedEmpName = useMemo(() => {
    if (!selectedEmployee) return "";
    return (
      selectedEmployee.display_name?.trim() ||
      selectedEmployee.full_name?.trim() ||
      `${selectedEmployee.last_name || ""} ${selectedEmployee.first_name || ""}`
    ).trim();
  }, [selectedEmployee]);

  const supervisorName = useMemo(() => {
    if (!selectedEmployee) return "—";
    const rep = (selectedEmployee as any).reports_to || (selectedEmployee as any).line_manager;
    if (!rep) return "—";
    return supervisorsMap[rep] || rep || "—";
  }, [selectedEmployee, supervisorsMap]);

  const headOfDepartmentName = useMemo(() => {
    if (!selectedEmployee) return "—";
    const rawHod = ((selectedEmployee as any).head_of_department || "").trim();
    if (rawHod && rawHod !== "—" && rawHod.toLowerCase() !== "none") {
      return rawHod;
    }
    const hodId = (selectedEmployee as any).head_of_department_id;
    if (hodId) {
      return supervisorsMap[hodId] || hodId || "—";
    }
    return "—";
  }, [selectedEmployee, supervisorsMap]);

  const [extraApproverPhotos, setExtraApproverPhotos] = useState<Record<string, { avatarUrl?: string; position?: string }>>({});

  const supervisorEmp = useMemo(() => {
    if (!selectedEmployee) return null;
    const rep = (selectedEmployee as any).reports_to || (selectedEmployee as any).line_manager;
    if (!rep) return null;
    const repStr = String(rep).toLowerCase().trim();
    return employees.find((e: any) =>
      e.id === rep ||
      e.employee_code === rep ||
      e.biometric_user_id === rep ||
      (e.display_name && e.display_name.toLowerCase().trim() === repStr) ||
      (e.full_name && e.full_name.toLowerCase().trim() === repStr) ||
      (`${e.last_name || ""} ${e.first_name || ""}`.trim().toLowerCase() === repStr) ||
      (`${e.first_name || ""} ${e.last_name || ""}`.trim().toLowerCase() === repStr)
    ) || null;
  }, [selectedEmployee, employees]);

  const hodEmp = useMemo(() => {
    if (!selectedEmployee) return null;
    const hod = (selectedEmployee as any).head_of_department_id || (selectedEmployee as any).head_of_department;
    if (!hod) return null;
    const hodStr = String(hod).toLowerCase().trim();
    return employees.find((e: any) =>
      e.id === hod ||
      e.employee_code === hod ||
      (e.display_name && e.display_name.toLowerCase().trim() === hodStr) ||
      (e.full_name && e.full_name.toLowerCase().trim() === hodStr) ||
      (`${e.last_name || ""} ${e.first_name || ""}`.trim().toLowerCase() === hodStr) ||
      (`${e.first_name || ""} ${e.last_name || ""}`.trim().toLowerCase() === hodStr)
    ) || null;
  }, [selectedEmployee, employees]);

  useEffect(() => {
    if (!selectedEmployee) return;
    const rep = (selectedEmployee as any).reports_to;
    const name = supervisorName;
    const lookupKey = rep || name;
    if (!lookupKey || lookupKey === "—" || lookupKey === "Unknown") return;

    if (supervisorEmp?.avatar_url || extraApproverPhotos[lookupKey]) return;

    let active = true;
    const fetchPromise = rep && rep.length > 20
      ? api.get<any>(`/employees/${encodeURIComponent(rep)}`)
      : api.get<any[]>(`/employees/directory?search=${encodeURIComponent(name || rep)}`).then((res) => Array.isArray(res) && res.length > 0 ? res[0] : null);

    fetchPromise
      .then((data) => {
        if (active && data) {
          setExtraApproverPhotos((prev) => ({
            ...prev,
            [lookupKey]: {
              avatarUrl: data.avatar_url || undefined,
              position: data.position || data.role || undefined,
            },
          }));
        }
      })
      .catch(() => {
        /* ignore */
      });

    return () => { active = false; };
  }, [selectedEmployee, supervisorName, supervisorEmp, extraApproverPhotos]);

  const supervisorAvatarUrl = supervisorEmp?.avatar_url || extraApproverPhotos[(selectedEmployee as any)?.reports_to || supervisorName]?.avatarUrl;
  const supervisorPosition = supervisorEmp?.position || supervisorEmp?.role || extraApproverPhotos[(selectedEmployee as any)?.reports_to || supervisorName]?.position;

  const hodAvatarUrl = hodEmp?.avatar_url || extraApproverPhotos[(selectedEmployee as any)?.head_of_department_id || headOfDepartmentName]?.avatarUrl;
  const hodPosition = hodEmp?.position || hodEmp?.role || extraApproverPhotos[(selectedEmployee as any)?.head_of_department_id || headOfDepartmentName]?.position;

  const displayedSupervisorName = supervisorName !== "Unknown" && supervisorName !== "—" ? supervisorName : "Direct Line Manager / Supervisor";
  const isSpecificHod = Boolean(headOfDepartmentName && headOfDepartmentName !== "—" && headOfDepartmentName.toLowerCase() !== "none");
  const displayedHodName = isSpecificHod ? headOfDepartmentName : "Human Resources / Business Unit Head";

  const empCode =
    selectedEmployee?.employee_code ||
    selectedEmployee?.biometric_user_id ||
    "1";
  const siteName =
    selectedEmployee?.site ||
    selectedEmployee?.work_locations?.name ||
    selectedEmployee?.branches?.name ||
    "FPHQ";
  const designation = selectedEmployee?.role || "Executive Director";
  const department = selectedEmployee?.department || "OFFICE OF EXECUTIVE DIRECTOR";
  const empType = selectedEmployee?.employment_type || "FULL-TIME";
  const contractType = selectedEmployee?.contract_type || "PERMANENT (UDC)";
  const joinDateDisplay = selectedEmployee?.join_date
    ? formatDateDisplay(selectedEmployee.join_date)
    : "19/10/2016";

  const rawSalary = selectedEmployee?.basic_salary ?? selectedEmployee?.contract_rate ?? null;
  const currency = selectedEmployee?.contract_rate_currency || "USD";
  const numSalary = rawSalary !== null && rawSalary !== undefined && rawSalary !== "" ? Number(rawSalary) : 650;
  const formattedSalary = `${currency} ${Number.isNaN(numSalary) ? "650.00" : numSalary.toFixed(2)}`;
  const frequency = selectedEmployee?.contract_rate_frequency || "Monthly";
  const taxMethod = selectedEmployee?.tax_method || "Gross";

  // Filter employees for combobox
  const filteredEmployees = useMemo(() => {
    const term = empSearch.toLowerCase().trim();
    if (!term) return employees;
    return employees.filter((e) => {
      const name = (
        e.display_name ||
        e.full_name ||
        `${e.last_name || ""} ${e.first_name || ""}`
      ).toLowerCase();
      const code = (e.employee_code || e.biometric_user_id || "").toLowerCase();
      const dept = (e.department || "").toLowerCase();
      return name.includes(term) || code.includes(term) || dept.includes(term);
    });
  }, [employees, empSearch]);

  // Recalculate total days when dates change
  const handleFromDateChange = (val: string) => {
    setFromDate(val);
    if (val && toDate) {
      const start = new Date(val);
      const end = new Date(toDate);
      if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())) {
        const diffDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / (1000 * 3600 * 24)) + 1);
        setTotalDays(diffDays);
      }
    }
  };

  const handleToDateChange = (val: string) => {
    setToDate(val);
    if (fromDate && val) {
      const start = new Date(fromDate);
      const end = new Date(val);
      if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())) {
        const diffDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / (1000 * 3600 * 24)) + 1);
        setTotalDays(diffDays);
      }
    }
  };

  // Submit Mission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalEmpId = selectedEmpId || myEmployee?.id;
    if (!finalEmpId) {
      toast("Validation", "Please select an employee", "error");
      return;
    }
    if (!subject.trim()) {
      toast("Validation", "Please enter Mission Subject", "error");
      return;
    }
    if (!detail.trim()) {
      toast("Validation", "Please enter Mission Detail", "error");
      return;
    }

    setSubmitting(true);
    try {
      await submitMissionTask({
        userEmail: user?.email,
        selectedEmpId: finalEmpId,
        primaryEmployee: selectedEmployee,
        selectedOthers,
        missionType,
        missionFor,
        subject: subject.trim(),
        detail: detail.trim(),
        remark: remark.trim(),
        fromDate,
        toDate,
        totalDays,
        attachmentFile,
        fromTime,
        toTime,
        isOutsideWork: isWorkingOutside,
      });

      const msg = isSelfMode
        ? "Mission request submitted successfully"
        : isWorkingOutside
          ? `Working outside record created for ${selectedEmpName}`
          : `Mission created successfully for ${selectedEmpName}`;
      toast("Success", msg, "success");
      navigate(isWorkingOutside ? "/working-outside" : "/missions");
    } catch (err: any) {
      console.error("Create mission failed:", err);
      toast("Error", err.message || "Failed to create mission", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 space-y-6">
      {/* Top Header */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
        <h1 className="text-xl font-normal text-slate-800 dark:text-slate-100 tracking-tight">
          {pageTitle}
        </h1>
        <button
          type="button"
          onClick={() => navigate(isWorkingOutside ? "/working-outside" : "/missions")}
          className="inline-flex items-center gap-1.5 px-3 py-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium rounded transition-colors cursor-pointer border border-slate-300/80 dark:border-slate-700 shadow-2xs"
        >
          <i className="ri-arrow-left-line text-sm" />
          <span>Back</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 sm:p-8 shadow-xs">
        {/* ========================================================= */}
        {/* SECTION 1: EMPLOYEE INFO                                 */}
        {/* ========================================================= */}
        <div className="space-y-4">
          <h2 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">
            EMPLOYEE INFO
          </h2>

          {/* Employee Name Combobox - Only shown when NOT in self mode */}
          {!isSelfMode && (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
              <label className="sm:col-span-2 sm:text-right font-medium text-slate-700 dark:text-slate-300 text-xs">
                Employee Name <span className="text-rose-500">*</span>
              </label>

              <div className="sm:col-span-10 relative" ref={empDropdownRef}>
                <div
                  onClick={() => {
                    if (!shouldLoadEmployees) setShouldLoadEmployees(true);
                    setIsEmpDropdownOpen((prev) => !prev);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-xs text-slate-800 dark:text-slate-100 cursor-pointer hover:border-slate-400 focus-within:border-sky-500 transition-colors shadow-2xs"
                >
                  <span className={selectedEmpName ? "font-medium" : "text-slate-400"}>
                    {selectedEmpName || "Select employee..."}
                  </span>

                  <div className="flex items-center gap-1.5 text-slate-400">
                    {selectedEmpId && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedEmpId("");
                          setEmpSearch("");
                        }}
                        className="hover:text-rose-500 p-0.5"
                      >
                        <i className="ri-close-line text-sm" />
                      </button>
                    )}
                    <i className={`ri-arrow-down-s-line text-sm transition-transform duration-150 ${isEmpDropdownOpen ? "rotate-180" : ""}`} />
                  </div>
                </div>

                {/* Combobox Dropdown Menu */}
                {isEmpDropdownOpen && (
                  <div className="absolute left-0 right-0 top-full mt-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md shadow-xl py-1 z-50 animate-in fade-in zoom-in-95 duration-100">
                    <div className="p-2 border-b border-slate-100 dark:border-slate-700">
                      <input
                        type="text"
                        autoFocus
                        value={empSearch}
                        onChange={(e) => setEmpSearch(e.target.value)}
                        placeholder="Search employee..."
                        onClick={(e) => e.stopPropagation()}
                        className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-xs focus:outline-none focus:border-sky-500 text-slate-800 dark:text-slate-100"
                      />
                    </div>

                    <div className="max-h-60 overflow-y-auto divide-y divide-slate-50 dark:divide-slate-700/50">
                      {loadingEmployees ? (
                        <div className="p-3 text-center text-xs text-slate-400">
                          Loading employees...
                        </div>
                      ) : filteredEmployees.length === 0 ? (
                        <div className="p-3 text-center text-xs text-slate-400">
                          No employees found
                        </div>
                      ) : (
                        filteredEmployees.map((emp) => {
                          const name = (
                            emp.display_name?.trim() ||
                            emp.full_name?.trim() ||
                            `${emp.last_name || ""} ${emp.first_name || ""}`
                          ).trim();
                          const isSelected = emp.id === selectedEmpId;
                          return (
                            <div
                              key={emp.id}
                              onClick={() => {
                                setSelectedEmpId(emp.id);
                                setIsEmpDropdownOpen(false);
                                setEmpSearch("");
                              }}
                              className={`px-3 py-2 text-xs flex items-center justify-between cursor-pointer transition-colors ${
                                isSelected
                                  ? "bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 font-semibold"
                                  : "hover:bg-slate-50 dark:hover:bg-slate-700/50 text-slate-700 dark:text-slate-200"
                              }`}
                            >
                              <div>
                                <p className="font-medium">{name}</p>
                                <p className="text-[11px] text-slate-400">
                                  {emp.employee_code || emp.biometric_user_id || "No Code"} • {emp.department || "No Department"}
                                </p>
                              </div>
                              {isSelected && <i className="ri-check-line text-sky-600" />}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Employee Card Preview matching LeaveEmployeeDetailsCard */}
          {selectedEmployee && (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              {!isSelfMode && <div className="sm:col-span-2" />}
              <div className={isSelfMode ? "sm:col-span-12" : "sm:col-span-10"}>
                <LeaveEmployeeDetailsCard
                  selectedEmployee={selectedEmployee as any}
                  supervisorName={supervisorName}
                  headOfDepartmentName={headOfDepartmentName}
                />
              </div>
            </div>
          )}
        </div>

        {/* ========================================================= */}
        {/* SECTION 2: MISSION INFO                                   */}
        {/* ========================================================= */}
        <div className="space-y-4 pt-6 border-t border-slate-100 dark:border-slate-800">
          <h2 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">
            MISSION INFO
          </h2>

          {/* Mission Type */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
            <label className="sm:col-span-2 sm:text-right font-medium text-slate-700 dark:text-slate-300 text-xs">
              Mission Type <span className="text-rose-500">*</span>
            </label>
            <div className="sm:col-span-10">
              <select
                value={missionType}
                onChange={(e) => setMissionType(e.target.value)}
                required
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-xs focus:outline-none focus:border-sky-500 text-slate-800 dark:text-slate-100 cursor-pointer shadow-2xs"
              >
                <option value="">Search...</option>
                {activeMissionTypes.map((t) => (
                  <option key={t.id} value={t.name}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Mission For */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
            <label className="sm:col-span-2 sm:text-right font-medium text-slate-700 dark:text-slate-300 text-xs">
              Mission For
            </label>
            <div className="sm:col-span-10 flex items-center gap-6 text-xs text-slate-700 dark:text-slate-200">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="missionFor"
                  value="daily"
                  checked={missionFor === "daily"}
                  onChange={() => { setMissionFor("daily"); setTotalDays(1); }}
                  className="text-sky-600 focus:ring-sky-500"
                />
                <span>Daily</span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="missionFor"
                  value="hourly"
                  checked={missionFor === "hourly"}
                  onChange={() => { setMissionFor("hourly"); setTotalDays(1); }}
                  className="text-sky-600 focus:ring-sky-500"
                />
                <span>Hourly</span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="missionFor"
                  value="half_day"
                  checked={missionFor === "half_day"}
                  onChange={() => { setMissionFor("half_day"); setTotalDays(0.5); }}
                  className="text-sky-600 focus:ring-sky-500"
                />
                <span>Half Day</span>
              </label>
            </div>
          </div>

          {/* Mission Subject */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
            <label className="sm:col-span-2 sm:text-right font-medium text-slate-700 dark:text-slate-300 text-xs">
              Mission Subject <span className="text-rose-500">*</span>
            </label>
            <div className="sm:col-span-10">
              <input
                type="text"
                required
                placeholder="Mission Subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-xs focus:outline-none focus:border-sky-500 text-slate-800 dark:text-slate-100 shadow-2xs"
              />
            </div>
          </div>

          {/* From Date */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
            <label className="sm:col-span-2 sm:text-right font-medium text-slate-700 dark:text-slate-300 text-xs">
              From Date <span className="text-rose-500">*</span>
            </label>
            <div className="sm:col-span-10">
              <DatePickerDMY
                required
                value={fromDate}
                onChange={handleFromDateChange}
                placeholder="DD/MM/YYYY"
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-xs focus:outline-none focus:border-sky-500 text-slate-800 dark:text-slate-100 shadow-2xs pr-9 font-normal tracking-normal"
              />
            </div>
          </div>

          {/* To Date */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
            <label className="sm:col-span-2 sm:text-right font-medium text-slate-700 dark:text-slate-300 text-xs">
              To Date <span className="text-rose-500">*</span>
            </label>
            <div className="sm:col-span-10">
              <DatePickerDMY
                required
                value={toDate}
                onChange={handleToDateChange}
                placeholder="DD/MM/YYYY"
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-xs focus:outline-none focus:border-sky-500 text-slate-800 dark:text-slate-100 shadow-2xs pr-9 font-normal tracking-normal"
              />
            </div>
          </div>

          {/* From Time & To Time (Hourly or Half Day) */}
          {(missionFor === "hourly" || missionFor === "half_day") && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                <label className="sm:col-span-2 sm:text-right font-medium text-slate-700 dark:text-slate-300 text-xs">
                  From Time <span className="text-rose-500">*</span>
                </label>
                <div className="sm:col-span-10">
                  <TimeSegmentInput
                    value={fromTime}
                    onChange={setFromTime}
                    defaultTime="08:00 AM"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                <label className="sm:col-span-2 sm:text-right font-medium text-slate-700 dark:text-slate-300 text-xs">
                  To Time <span className="text-rose-500">*</span>
                </label>
                <div className="sm:col-span-10">
                  <TimeSegmentInput
                    value={toTime}
                    onChange={setToTime}
                    defaultTime="05:00 PM"
                  />
                </div>
              </div>
            </>
          )}

          {/* Total Days (only shown for Daily) */}
          {missionFor === "daily" && (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
              <label className="sm:col-span-2 sm:text-right font-medium text-slate-700 dark:text-slate-300 text-xs">
                Total Days <span className="text-rose-500">*</span>
              </label>
              <div className="sm:col-span-10">
                <div className="inline-flex items-center border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 overflow-hidden shadow-2xs w-full max-w-[260px]">
                  <button
                    type="button"
                    onClick={() => setTotalDays((d) => Math.max(0.5, d - 1))}
                    className="px-3.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-sm font-semibold cursor-pointer transition-colors border-r border-slate-200 dark:border-slate-700"
                  >
                    ‹
                  </button>
                  <div className="flex-1 text-center font-medium text-xs text-slate-800 dark:text-slate-100 py-1.5">
                    {totalDays}
                  </div>
                  <button
                    type="button"
                    onClick={() => setTotalDays((d) => d + 1)}
                    className="px-3.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-sm font-semibold cursor-pointer transition-colors border-l border-slate-200 dark:border-slate-700"
                  >
                    ›
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Mission Detail */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
            <label className="sm:col-span-2 sm:text-right font-medium text-slate-700 dark:text-slate-300 text-xs pt-2">
              Mission Detail <span className="text-rose-500">*</span>
            </label>
            <div className="sm:col-span-10">
              <textarea
                required
                rows={3}
                placeholder="Mission Detail"
                value={detail}
                onChange={(e) => setDetail(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-xs focus:outline-none focus:border-sky-500 text-slate-800 dark:text-slate-100 shadow-2xs resize-y"
              />
            </div>
          </div>

          {/* Remark */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
            <label className="sm:col-span-2 sm:text-right font-medium text-slate-700 dark:text-slate-300 text-xs pt-2">
              Remark
            </label>
            <div className="sm:col-span-10">
              <textarea
                rows={3}
                placeholder="Remark"
                value={remark}
                onChange={(e) => setRemark(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-xs focus:outline-none focus:border-sky-500 text-slate-800 dark:text-slate-100 shadow-2xs resize-y"
              />
            </div>
          </div>
        </div>

        {/* ========================================================= */}
        {/* SECTION 3: TABS (Employee on Mission / Approver Info)     */}
        {/* ========================================================= */}
        <div className="space-y-4 pt-6 border-t border-slate-100 dark:border-slate-800">
          {/* Section Tabs Header */}
          <div className="flex items-center gap-8 border-b border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setSection3Tab("employee_on_mission")}
              className={`pb-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                section3Tab === "employee_on_mission"
                  ? "border-[#0284c7] text-[#0284c7] font-bold"
                  : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              Employee on Mission
            </button>

            <button
              type="button"
              onClick={() => setSection3Tab("approver_info")}
              className={`pb-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                section3Tab === "approver_info"
                  ? "border-[#0284c7] text-[#0284c7] font-bold"
                  : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              Approver Information
            </button>
          </div>

          {/* TAB 1: Employee on Mission */}
          {section3Tab === "employee_on_mission" ? (
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">
                  EMPLOYEE ON MISSION
                </h3>
                <button
                  type="button"
                  onClick={() => setIsAddOtherModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#0284c7] text-[#0284c7] hover:bg-sky-50 dark:hover:bg-sky-950/40 rounded text-xs font-medium cursor-pointer transition-colors shadow-2xs"
                >
                  <i className="ri-add-circle-line text-sm" />
                  <span>Add Employees</span>
                </button>
              </div>

              {/* Table matching screenshot */}
              <div className="border border-slate-200 dark:border-slate-700 rounded-md overflow-hidden text-xs">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="py-2.5 px-4 w-12 text-center">No.</th>
                      <th className="py-2.5 px-4">Employee Code</th>
                      <th className="py-2.5 px-4">Employee Name</th>
                      <th className="py-2.5 px-4">Department</th>
                      <th className="py-2.5 px-4">Designation</th>
                      <th className="py-2.5 px-4 w-12 text-center"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedOthers.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-4 px-4 text-center bg-white dark:bg-slate-900 text-slate-400 select-none font-normal"
                        >
                          Empty Allotment
                        </td>
                      </tr>
                    ) : (
                      selectedOthers.map((emp, idx) => {
                        const name = (
                          emp.display_name?.trim() ||
                          emp.full_name?.trim() ||
                          `${emp.last_name || ""} ${emp.first_name || ""}`
                        ).trim();
                        return (
                          <tr
                            key={emp.id}
                            className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50/60 dark:hover:bg-slate-800/60 transition-colors"
                          >
                            <td className="py-2.5 px-4 text-center text-slate-400 font-semibold">{idx + 1}</td>
                            <td className="py-2.5 px-4 font-mono font-medium text-slate-700 dark:text-slate-200">
                              {emp.employee_code || emp.biometric_user_id || "—"}
                            </td>
                            <td className="py-2.5 px-4 font-bold text-slate-900 dark:text-slate-100">
                              {name}
                            </td>
                            <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                              {emp.department || "—"}
                            </td>
                            <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                              {emp.role || "—"}
                            </td>
                            <td className="py-2.5 px-4 text-center">
                              <button
                                type="button"
                                onClick={() => setSelectedOthers((prev) => prev.filter((o) => o.id !== emp.id))}
                                className="text-slate-400 hover:text-rose-500 cursor-pointer transition-colors p-1"
                                title="Remove employee"
                              >
                                <i className="ri-close-line text-sm" />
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
          ) : (
            /* TAB 2: Approver Information */
            <div className="space-y-3 pt-1">
              <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">
                APPROVER INFORMATION
              </h3>

              <div className="border border-slate-200 dark:border-slate-700 rounded-md overflow-hidden text-xs">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="py-2.5 px-4 w-12 text-center">No.</th>
                      <th className="py-2.5 px-4 w-36">Approval condition</th>
                      <th className="py-2.5 px-4 w-40">Flow title</th>
                      <th className="py-2.5 px-4 w-36">Flow Type</th>
                      <th className="py-2.5 px-4">Approver</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    <tr className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-4 text-center text-slate-400 font-semibold">1</td>
                      <td className="py-2.5 px-4 font-bold text-slate-700 dark:text-slate-200">AND</td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 font-medium">Direct Supervisor</td>
                      <td className="py-2.5 px-4">
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-medium border border-slate-200 dark:border-slate-700">
                          Supervisor
                        </span>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {supervisorAvatarUrl ? (
                            <img
                              src={supervisorAvatarUrl}
                              alt={displayedSupervisorName}
                              className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700 shadow-2xs"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full border border-slate-200/80 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs text-slate-700 dark:text-slate-200 font-bold text-xs">
                              {getApproverInitials(displayedSupervisorName)}
                            </div>
                          )}
                          <div className="flex flex-col min-w-0">
                            <span className="font-semibold text-xs text-slate-900 dark:text-white truncate leading-tight">
                              {displayedSupervisorName}
                            </span>
                            {supervisorPosition && (
                              <span className="text-[11px] font-medium text-[#0284c7] dark:text-[#38bdf8] truncate leading-tight">
                                {supervisorPosition}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                    <tr className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-4 text-center text-slate-400 font-semibold">2</td>
                      <td className="py-2.5 px-4 font-bold text-slate-700 dark:text-slate-200">AND</td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 font-medium">Head of Department / HR</td>
                      <td className="py-2.5 px-4">
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-medium border border-slate-200 dark:border-slate-700">
                          HR Admin
                        </span>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {hodAvatarUrl ? (
                            <img
                              src={hodAvatarUrl}
                              alt={displayedHodName}
                              className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700 shadow-2xs"
                            />
                          ) : isSpecificHod ? (
                            <div className="w-8 h-8 rounded-full border border-slate-200/80 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs text-slate-700 dark:text-slate-200 font-bold text-xs">
                              {getApproverInitials(displayedHodName)}
                            </div>
                          ) : (
                            <div className="w-8 h-8 rounded-full border border-slate-200/80 dark:border-slate-700 bg-sky-50 dark:bg-sky-950/40 text-[#0284c7] dark:text-sky-400 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs font-bold text-xs">
                              <i className="ri-user-star-line text-sm" />
                            </div>
                          )}
                          <div className="flex flex-col min-w-0">
                            <span className="font-semibold text-xs text-slate-900 dark:text-white truncate leading-tight">
                              {displayedHodName}
                            </span>
                            {hodPosition && (
                              <span className="text-[11px] font-medium text-[#0284c7] dark:text-[#38bdf8] truncate leading-tight">
                                {hodPosition}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* ========================================================= */}
        {/* SECTION 4: ATTACHMENT INFO                                */}
        {/* ========================================================= */}
        <div className="space-y-4 pt-6 border-t border-slate-100 dark:border-slate-800">
          <h2 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">
            ATTACHMENT INFO
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
            <label className="sm:col-span-2 sm:text-right font-medium text-slate-700 dark:text-slate-300 text-xs pt-2">
              Attachment
            </label>

            <div className="sm:col-span-10">
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) setAttachmentFile(f);
                }}
              />

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragOver(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) setAttachmentFile(f);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`w-full border border-dashed rounded-md py-6 px-4 text-center cursor-pointer transition-colors ${
                  isDragOver
                    ? "border-sky-500 bg-sky-50/50 dark:bg-sky-950/30"
                    : "border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/50 hover:border-sky-400"
                }`}
              >
                <div className="flex items-center justify-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                  <i className="ri-upload-cloud-2-line text-base text-slate-400" />
                  {attachmentFile ? (
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sky-600 dark:text-sky-400 truncate max-w-xs">
                        {attachmentFile.name}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        ({(attachmentFile.size / 1024).toFixed(1)} KB)
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setAttachmentFile(null);
                        }}
                        className="p-1 text-slate-400 hover:text-rose-500 transition-colors ml-1"
                        title="Remove attachment"
                      >
                        <i className="ri-close-line text-sm" />
                      </button>
                    </div>
                  ) : (
                    <span>
                      Drop file here or{" "}
                      <span className="text-sky-600 dark:text-sky-400 font-semibold hover:underline">
                        Browse
                      </span>
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ========================================================= */}
        {/* FOOTER ACTIONS: SAVE & DISCARD                             */}
        {/* ========================================================= */}
        <div className="pt-6 border-t border-slate-100 dark:border-slate-800 flex items-center gap-3">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2 bg-[#253C7D] hover:bg-[#1E3066] text-white rounded text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-50 transition-colors"
          >
            <i className={submitting ? "ri-loader-4-line animate-spin text-sm" : "ri-save-line text-sm"} />
            <span>{submitting ? "Saving..." : "Save"}</span>
            <i className="ri-arrow-down-s-line text-xs ml-0.5" />
          </button>

          <button
            type="button"
            onClick={() => navigate("/missions")}
            className="inline-flex items-center gap-1.5 px-4 py-2 border border-slate-300 dark:border-slate-700 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded text-xs font-medium cursor-pointer transition-colors shadow-2xs"
          >
            <i className="ri-close-line text-sm" />
            <span>Discard</span>
          </button>
        </div>
      </form>

      {/* ========================================================= */}
      {/* MODAL: ADD OTHER EMPLOYEES                                */}
      {/* ========================================================= */}
      {isAddOtherModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl max-w-lg w-full overflow-hidden animate-in zoom-in-95 duration-100 flex flex-col max-h-[80vh]">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                Add Team Members on Mission
              </h3>
              <button
                type="button"
                onClick={() => {
                  setIsAddOtherModalOpen(false);
                  setOtherSearch("");
                }}
                className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <i className="ri-close-line text-base" />
              </button>
            </div>

            <div className="p-4 space-y-3 flex-1 overflow-hidden flex flex-col">
              <div className="relative">
                <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
                <input
                  type="text"
                  autoFocus
                  value={otherSearch}
                  onChange={(e) => setOtherSearch(e.target.value)}
                  placeholder="Search by employee name or code..."
                  className="w-full pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-xs focus:outline-none focus:border-sky-500 text-slate-800 dark:text-slate-100"
                />
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-700 rounded">
                {employees
                  .filter(
                    (e) =>
                      e.id !== selectedEmpId &&
                      !selectedOthers.some((o) => o.id === e.id)
                  )
                  .filter((e) => {
                    const term = otherSearch.toLowerCase();
                    const name = (
                      e.display_name ||
                      e.full_name ||
                      `${e.last_name || ""} ${e.first_name || ""}`
                    ).toLowerCase();
                    const code = (e.employee_code || e.biometric_user_id || "").toLowerCase();
                    return name.includes(term) || code.includes(term);
                  })
                  .slice(0, 20)
                  .map((emp) => {
                    const name = (
                      emp.display_name?.trim() ||
                      emp.full_name?.trim() ||
                      `${emp.last_name || ""} ${emp.first_name || ""}`
                    ).trim();
                    return (
                      <div
                        key={emp.id}
                        onClick={() => {
                          setSelectedOthers((prev) => [...prev, emp]);
                          setOtherSearch("");
                          setIsAddOtherModalOpen(false);
                        }}
                        className="px-3 py-2 text-xs flex items-center justify-between hover:bg-sky-50/70 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                      >
                        <div>
                          <p className="font-bold text-slate-800 dark:text-slate-100">{name}</p>
                          <p className="text-[11px] text-slate-400">
                            {emp.employee_code || emp.biometric_user_id || "—"} • {emp.department || "No Department"}
                          </p>
                        </div>
                        <span className="text-xs text-sky-600 dark:text-sky-400 font-medium">
                          + Add
                        </span>
                      </div>
                    );
                  })}
              </div>
            </div>

            <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setIsAddOtherModalOpen(false);
                  setOtherSearch("");
                }}
                className="px-4 py-1.5 text-xs font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

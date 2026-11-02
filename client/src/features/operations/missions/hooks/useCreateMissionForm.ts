import { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { useMyEmployee } from "@/hooks/useMyEmployee";
import { supabase } from "@/lib/supabase";
import { toast } from "@/components/Toast";
import { DEFAULT_MISSION_TYPES, MISSION_TYPES_STORAGE_KEY, type MissionTypeOption } from "../types";
import { submitMissionTask } from "@/features/time-attendance/attendance/components/schedule-matrix/missionTaskSubmit";
import type { FullEmployee } from "@/features/time-attendance/attendance/components/schedule-matrix/CellLeaveEmployeeCard";
import { fetchMissionTypes } from "../services/missionService";
import { api } from "@/shared/lib/apiClient";
import { formatDateToInput, getApproverInitials } from "../utils/missionDateUtils";

export function useCreateMissionForm() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { employee: myEmployee } = useMyEmployee();

  const mode = searchParams.get("mode") || "create"; // "self" | "for_employee" | "create"
  const isSelfMode = mode === "self";
  const isMissionRequest = mode === "self" || mode === "for_employee";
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

  // Load custom mission types from local storage if available
  useEffect(() => {
    try {
      const stored = localStorage.getItem(MISSION_TYPES_STORAGE_KEY);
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
    const rep = (selectedEmployee as any).reports_to || (selectedEmployee as any).line_manager;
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
      .catch(() => { /* ignore */ });

    return () => { active = false; };
  }, [selectedEmployee, supervisorName, supervisorEmp, extraApproverPhotos]);

  const supervisorAvatarUrl = supervisorEmp?.avatar_url || extraApproverPhotos[(selectedEmployee as any)?.reports_to || supervisorName]?.avatarUrl;
  const supervisorPosition = supervisorEmp?.position || supervisorEmp?.role || extraApproverPhotos[(selectedEmployee as any)?.reports_to || supervisorName]?.position;

  const hodAvatarUrl = hodEmp?.avatar_url || extraApproverPhotos[(selectedEmployee as any)?.head_of_department_id || headOfDepartmentName]?.avatarUrl;
  const hodPosition = hodEmp?.position || hodEmp?.role || extraApproverPhotos[(selectedEmployee as any)?.head_of_department_id || headOfDepartmentName]?.position;

  const displayedSupervisorName = supervisorName !== "Unknown" && supervisorName !== "—" ? supervisorName : "Direct Line Manager / Supervisor";
  const isSpecificHod = Boolean(headOfDepartmentName && headOfDepartmentName !== "—" && headOfDepartmentName.toLowerCase() !== "none");
  const displayedHodName = isSpecificHod ? headOfDepartmentName : "Human Resources / Business Unit Head";

  const filteredDropdownEmployees = useMemo(() => {
    if (!empSearch.trim()) return employees;
    const term = empSearch.toLowerCase().trim();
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

  return {
    navigate,
    isSelfMode,
    isMissionRequest,
    isWorkingOutside,
    pageTitle,
    employees,
    loadingEmployees,
    shouldLoadEmployees,
    setShouldLoadEmployees,
    selectedEmpId,
    setSelectedEmpId,
    empSearch,
    setEmpSearch,
    isEmpDropdownOpen,
    setIsEmpDropdownOpen,
    empDropdownRef,
    activeMissionTypes,
    missionType,
    setMissionType,
    missionFor,
    setMissionFor,
    subject,
    setSubject,
    fromTime,
    setFromTime,
    toTime,
    setToTime,
    fromDate,
    toDate,
    totalDays,
    setTotalDays,
    detail,
    setDetail,
    remark,
    setRemark,
    selectedOthers,
    setSelectedOthers,
    isAddOtherModalOpen,
    setIsAddOtherModalOpen,
    otherSearch,
    setOtherSearch,
    attachmentFile,
    setAttachmentFile,
    isDragOver,
    setIsDragOver,
    fileInputRef,
    showSalary,
    setShowSalary,
    submitting,
    selectedEmployee,
    selectedEmpName,
    supervisorName,
    headOfDepartmentName,
    supervisorAvatarUrl,
    supervisorPosition,
    hodAvatarUrl,
    hodPosition,
    displayedSupervisorName,
    displayedHodName,
    isSpecificHod,
    filteredDropdownEmployees,
    handleFromDateChange,
    handleToDateChange,
    handleSubmit,
    getApproverInitials,
  };
}


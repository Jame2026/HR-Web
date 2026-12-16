import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useMemo, useRef } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/features/auth";
import { useMyEmployee } from "@/hooks/useMyEmployee";
import { toast } from "@/components/Toast";
import type { MissionTypeOption } from "../types";
import { submitMissionTask } from "../services/submitMission";
import type { FullEmployee } from "@/features/attendance-scheduling";
import { fetchMissionTypes } from "../services/missionService";
import { api } from "@/shared/lib/apiClient";
import { formatDateToInput, getApproverInitials } from "../utils/missionDateUtils";

export function useCreateMissionForm() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const { user } = useAuth();
  const { employee: myEmployee } = useMyEmployee();

  const isWorkingOutside = searchParams.get("type") === "working-outside" || location.pathname.startsWith("/working-outside/");
  const mode = searchParams.get("mode") || (location.pathname.endsWith("/request") ? "self" : "create"); // "self" | "for_employee" | "create"
  const isSelfMode = mode === "self";
  const isMissionRequest = mode === "self" || mode === "for_employee";

  const pageTitle = useMemo(() => {
    if (isWorkingOutside && isSelfMode) return "Working Outside Request";
    if (isWorkingOutside) return "Create Working Outside";
    if (mode === "self") return "Mission Request";
    if (mode === "for_employee") return "Mission Request For";
    return "Create Mission";
  }, [isWorkingOutside, isSelfMode, mode]);

  const [employees, setEmployees] = useState<FullEmployee[]>([]);
  const [supervisorsMap, setSupervisorsMap] = useState<Record<string, string>>({});
  const [loadingEmployees, setLoadingEmployees] = useState(!isWorkingOutside || !isSelfMode);
  const [shouldLoadEmployees, setShouldLoadEmployees] = useState(!isWorkingOutside || !isSelfMode);

  // Form states
  const [selectedEmpId, setSelectedEmpId] = useState<string>("");
  const [empSearch, setEmpSearch] = useState("");
  const [isEmpDropdownOpen, setIsEmpDropdownOpen] = useState(false);
  const empDropdownRef = useRef<HTMLDivElement>(null);

  const [missionTypes, setMissionTypes] = useState<MissionTypeOption[]>([]);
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
        setMissionType((current) => types.some((type) => type.name === current) ? current : types[0].name);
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
  const [workLocation, setWorkLocation] = useState<{ address: string; latitude: number | null; longitude: number | null; accuracyM: number | null }>({ address: "", latitude: null, longitude: null, accuracyM: null });
  const [locating, setLocating] = useState(false);

  const captureWorkLocation = () => {
    if (!navigator.geolocation) { toast(appUiText("Location unavailable"), appUiText("This browser does not support GPS location."), "error"); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      let address = `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`;
      try {
        const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${coords.latitude}&lon=${coords.longitude}`);
        if (response.ok) { const data = await response.json(); address = data.display_name || address; }
      } catch { /* coordinates remain usable without reverse geocoding */ }
      setWorkLocation({ address, latitude: Number(coords.latitude.toFixed(6)), longitude: Number(coords.longitude.toFixed(6)), accuracyM: Math.round(coords.accuracy) });
      setLocating(false);
    }, (error) => { toast(appUiText("Location unavailable"), error.message || appUiText("Could not get your current location."), "error"); setLocating(false); }, { enableHighAccuracy: true, timeout: 15000 });
  };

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

  // Fetch employees directory
  useEffect(() => {
    if (!shouldLoadEmployees) return;

    let active = true;
    async function load() {
      setLoadingEmployees(true);
      try {
        const params = new URLSearchParams();
        if (isWorkingOutside) params.set("outsideWork", "true");
        const query = params.toString();
        const data = await api.get<FullEmployee[]>(`/missions/creation-context${query ? `?${query}` : ""}`);
        if (data && active) {
          setEmployees(data);
          const sm: Record<string, string> = {};
          data.forEach((e) => {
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
      toast(appUiText("Validation"), appUiText("Please select an employee"), "error");
      return;
    }
    if (!isWorkingOutside && !subject.trim()) {
      toast(appUiText("Validation"), appUiText("Please enter Mission Subject"), "error");
      return;
    }
    if (!isWorkingOutside && !detail.trim()) {
      toast(appUiText("Validation"), appUiText("Please enter Mission Detail"), "error");
      return;
    }
    if (isWorkingOutside && (workLocation.latitude == null || workLocation.longitude == null)) {
      toast(appUiText("Validation"), appUiText("Capture the current work site GPS location"), "error");
      return;
    }
    if (isWorkingOutside && !attachmentFile) {
      toast(appUiText("Validation"), appUiText("Please attach a supporting file"), "error");
      return;
    }

    setSubmitting(true);
    try {
      const outsideDate = isWorkingOutside ? formatDateToInput(new Date()) : fromDate;
      const outsideSubject = isWorkingOutside ? `Working Outside - ${selectedEmpName || finalEmpId}` : subject.trim();
      const outsideDetail = isWorkingOutside ? `Work site: ${workLocation.address || `${workLocation.latitude}, ${workLocation.longitude}`}` : detail.trim();
      await submitMissionTask({
        userEmail: user?.email,
        selectedEmpId: finalEmpId,
        primaryEmployee: selectedEmployee,
        selectedOthers: isWorkingOutside ? [] : selectedOthers,
        missionType: isWorkingOutside ? "Working Outside" : missionType,
        missionFor: isWorkingOutside ? "daily" : missionFor,
        subject: outsideSubject,
        detail: outsideDetail,
        remark: isWorkingOutside ? "" : remark.trim(),
        fromDate: outsideDate,
        toDate: isWorkingOutside ? outsideDate : toDate,
        totalDays: isWorkingOutside ? 1 : totalDays,
        attachmentFile,
        fromTime,
        toTime,
        isOutsideWork: isWorkingOutside,
        workLocation,
        isSelfRequest: isWorkingOutside && isSelfMode,
      });

      const msg = isWorkingOutside && isSelfMode
        ? "Working outside request submitted successfully"
        : isSelfMode
        ? "Mission request submitted successfully"
        : isWorkingOutside
          ? `Working outside record created for ${selectedEmpName}`
          : `Mission created successfully for ${selectedEmpName}`;
      toast(appUiText("Success"), msg, "success");
      navigate(isWorkingOutside ? "/working-outside" : "/missions");
    } catch (err: any) {
      console.error("Create mission failed:", err);
      toast(appUiText("Error"), err.message || appUiText("Failed to create mission"), "error");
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
    workLocation,
    locating,
    captureWorkLocation,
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


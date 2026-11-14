import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useRef, useMemo, useCallback, useEffect } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { usePermissions } from "@/features/auth";
import { useAuth } from "@/features/auth";
import { useBranchScope } from "@/context/BranchContext";
import type { Branch, Employee, BranchFormState } from "../types";
import { INITIAL_BRANCH_FORM } from "../constants";
import { useBranchesData } from "./useBranchesData";
import { useBranchLocation } from "./useBranchLocation";
import { useBranchMutations } from "./useBranchMutations";
import { branchToFormState } from "../utils/branchFormMapper";

export function useBranches() {
  const { user } = useAuth();
  const actorName = (user?.user_metadata?.display_name as string) || user?.email || "Unknown";
  const { role, isAdmin } = usePermissions();
  const roleName = role?.name || "Staff";
  const { isSuperAdmin, isBranchAdmin, userBranchId, effectiveBranchId, setSelectedBranchId } = useBranchScope();
  const canCreateBranch = isSuperAdmin || isAdmin;
  const canManage = isSuperAdmin || isAdmin || isBranchAdmin;

  const { branches, loading, loadBranches } = useBranchesData();
  const [selectedBranch, setSelectedBranch] = useState<Branch | null>(null);

  // Scoped branches: super admins see all branches; branch admins/staff see their own BU
  const allowedBranches = useMemo(() => {
    const isGlobalSuper = roleName.toLowerCase() === "super admin" || isSuperAdmin || isAdmin;
    if (isGlobalSuper && branches.length > 0) return branches;

    if (userBranchId) {
      const my = branches.filter((b) => b.id === userBranchId);
      if (my.length > 0) return my;
    }

    if (effectiveBranchId && effectiveBranchId !== "all") {
      const active = branches.filter((b) => b.id === effectiveBranchId);
      if (active.length > 0) return active;
    }
    return branches.slice(0, 1);
  }, [branches, userBranchId, roleName, isSuperAdmin, isAdmin, effectiveBranchId]);

  // Currently active BU displayed across tabs
  const activeBu = useMemo(() => {
    if (selectedBranch && allowedBranches.some((b) => b.id === selectedBranch.id)) {
      return selectedBranch;
    }
    if (effectiveBranchId && effectiveBranchId !== "all") {
      const found = branches.find((b) => b.id === effectiveBranchId);
      if (found && allowedBranches.some((b) => b.id === found.id)) return found;
    }
    const isGlobalSuper = roleName.toLowerCase() === "super admin" || isSuperAdmin || isAdmin;
    if (!isGlobalSuper && userBranchId) {
      const my = branches.find((b) => b.id === userBranchId);
      if (my) return my;
    }
    return allowedBranches[0] || branches[0] || null;
  }, [selectedBranch, allowedBranches, effectiveBranchId, branches, roleName, isSuperAdmin, isAdmin, userBranchId]);

  const [branchEmployees, setBranchEmployees] = useState<Employee[]>([]);
  const [empLoading, setEmpLoading] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingBranchId, setEditingBranchId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [form, setForm] = useState<BranchFormState>(INITIAL_BRANCH_FORM);
  const detailRequestId = useRef(0);

  const location = useBranchLocation({ showAddModal, form, setForm });
  const mutations = useBranchMutations({
    canCreateBranch,
    isBranchAdmin,
    userBranchId,
    actorName,
    roleName,
    editingBranchId,
    loadBranches,
    setShowAddModal,
    setEditingBranchId,
    selectedBranch,
    setSelectedBranch,
  });

  const loadBranchEmployees = useCallback(async (branchId: string) => {
    setEmpLoading(true);
    const requestId = ++detailRequestId.current;
    setBranchEmployees([]);
    try {
      const data = await api.get<Employee[]>(`/employees/directory?branchId=${encodeURIComponent(branchId)}`);
      if (requestId !== detailRequestId.current) return;
      setBranchEmployees([...data].sort((a, b) => (a.department || "").localeCompare(b.department || "")));
    } catch (error) {
      if (requestId !== detailRequestId.current) return;
      setBranchEmployees([]);
      toast(appUiText("Could not load branch employees"), error instanceof Error ? error.message : appUiText("Please try again."), "error");
    } finally {
      if (requestId === detailRequestId.current) setEmpLoading(false);
    }
  }, []);

  // Automatically fetch staff whenever the active BU changes
  useEffect(() => {
    if (activeBu?.id) {
      loadBranchEmployees(activeBu.id);
    } else {
      detailRequestId.current += 1;
      setBranchEmployees([]);
      setEmpLoading(false);
    }
  }, [activeBu?.id, loadBranchEmployees]);

  useEffect(() => () => { detailRequestId.current += 1; }, []);

  const filteredBranches = useMemo(() => {
    return branches.filter((b) => {
      const q = searchTerm.toLowerCase();
      const match = b.name.toLowerCase().includes(q) || b.location.toLowerCase().includes(q) || b.manager_name.toLowerCase().includes(q);
      return match && (filterStatus === "all" || b.status === filterStatus);
    });
  }, [branches, searchTerm, filterStatus]);

  const deptGroups = useMemo(() => {
    const map: Record<string, Employee[]> = {};
    branchEmployees.forEach((emp) => {
      const dept = emp.department || "Other";
      if (!map[dept]) map[dept] = [];
      map[dept].push(emp);
    });
    return map;
  }, [branchEmployees]);

  return {
    branches,
    loading,
    selectedBranch,
    setSelectedBranch,
    activeBu,
    allowedBranches,
    setSelectedBranchId,
    branchEmployees,
    empLoading,
    showAddModal,
    setShowAddModal,
    editingBranchId,
    searchTerm,
    setSearchTerm,
    filterStatus,
    setFilterStatus,
    submitting: mutations.submitting,
    locating: location.locating,
    geocoding: location.geocoding,
    addressLookup: location.addressLookup,
    setAddressLookup: location.setAddressLookup,
    addressInputRef: location.addressInputRef,
    form,
    setForm,
    canCreateBranch,
    canManage,
    isAdmin,
    isSuperAdmin,
    userBranchId,
    filteredBranches,
    filtered: filteredBranches,
    deptGroups,
    totalEmployees: branches.reduce((sum, b) => sum + (b.employee_count || 0), 0),
    activeBranches: branches.filter((b) => b.status === "active").length,
    openDetail: (b: Branch) => { setSelectedBranch(b); loadBranchEmployees(b.id); },
    closeDetail: () => { detailRequestId.current += 1; setSelectedBranch(null); setBranchEmployees([]); setEmpLoading(false); },
    openEditModal: (b: Branch) => {
      setEditingBranchId(b.id);
      setForm(branchToFormState(b));
      location.setAddressLookup(b.physical_address || b.location || "");
      setShowAddModal(true);
    },
    openAddModal: () => {
      setEditingBranchId(null);
      setForm(INITIAL_BRANCH_FORM);
      location.setAddressLookup("");
      setShowAddModal(true);
    },
    closeModal: () => { setShowAddModal(false); setEditingBranchId(null); },
    handleAddBranch: (e: React.FormEvent) => { e.preventDefault(); return mutations.handleAddBranch(form); },
    useCurrentLocation: location.useCurrentLocation,
    handleGeocodeAddress: location.handleGeocodeAddress,
    toggleBranchStatus: mutations.toggleBranchStatus,
    handleDeleteBranch: mutations.handleDeleteBranch,
  };
}

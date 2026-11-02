import React, { useState, useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { usePermissions } from "@/hooks/usePermissions";
import { DEFAULT_MISSION_TYPES, type MissionTypeOption } from "../types";
import { fetchMissionTypes, saveMissionTypes } from "../services/missionService";
import { toast } from "@/components/Toast";

const STORAGE_KEY = "hrm_custom_mission_types";

export default function MissionSettingsPage() {
  const navigate = useNavigate();
  const { isAdmin, isSuperAdmin, loading: permsLoading } = usePermissions();

  const [types, setTypes] = useState<MissionTypeOption[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      /* ignore */
    }
    return DEFAULT_MISSION_TYPES;
  });

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [isStatusDropdownOpen, setIsStatusDropdownOpen] = useState(false);
  const statusDropdownRef = useRef<HTMLDivElement>(null);

  // Action dropdown state: row id currently open
  const [activeActionId, setActiveActionId] = useState<string | null>(null);
  const actionMenuRef = useRef<HTMLDivElement>(null);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingType, setEditingType] = useState<MissionTypeOption | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [remark, setRemark] = useState("");
  const [status, setStatus] = useState<"Active" | "Disabled">("Active");

  // Save to database & state
  const saveTypes = (newTypes: MissionTypeOption[]) => {
    setTypes(newTypes);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newTypes));
    } catch {
      /* ignore */
    }
    saveMissionTypes(newTypes).catch((err) => {
      console.warn("Failed to persist mission types to database:", err);
    });
  };

  useEffect(() => {
    let active = true;
    fetchMissionTypes().then((data) => {
      if (active && data && data.length > 0) {
        setTypes(data);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        } catch {
          /* ignore */
        }
      }
    }).catch(() => {
      /* ignore */
    });
    return () => {
      active = false;
    };
  }, []);

  // Close menus on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (statusDropdownRef.current && !statusDropdownRef.current.contains(e.target as Node)) {
        setIsStatusDropdownOpen(false);
      }
      if (actionMenuRef.current && !actionMenuRef.current.contains(e.target as Node)) {
        setActiveActionId(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleOpenAdd = () => {
    setEditingType(null);
    setCode("");
    setName("");
    setRemark("");
    setStatus("Active");
    setModalOpen(true);
  };

  const handleOpenEdit = (t: MissionTypeOption) => {
    setEditingType(t);
    setCode(t.code || "");
    setName(t.name);
    setRemark(t.remark || t.description || "");
    const normalizedStatus = (t.status || "").toLowerCase() === "disabled" ? "Disabled" : "Active";
    setStatus(normalizedStatus);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast("Validation", "Please enter Mission Type Name", "error");
      return;
    }

    if (editingType) {
      const updated = types.map((t) =>
        t.id === editingType.id
          ? {
              ...t,
              code: code.trim().toUpperCase(),
              name: name.trim(),
              remark: remark.trim(),
              description: remark.trim(),
              status,
            }
          : t
      );
      saveTypes(updated);
      toast("Saved", "Mission type updated successfully.", "success");
    } else {
      const newType: MissionTypeOption = {
        id: String(Date.now()),
        code: (code.trim() || `MT${types.length + 1}`).toUpperCase(),
        name: name.trim(),
        remark: remark.trim(),
        description: remark.trim(),
        status,
      };
      saveTypes([...types, newType]);
      toast("Created", "New mission type added.", "success");
    }
    setModalOpen(false);
  };

  const handleToggleStatus = (t: MissionTypeOption) => {
    const isCurrentlyActive = (t.status || "").toLowerCase() === "active";
    const nextStatus = isCurrentlyActive ? "Disabled" : "Active";
    const updated = types.map((item) =>
      item.id === t.id ? { ...item, status: nextStatus } : item
    );
    saveTypes(updated);
    toast("Status Updated", `${t.name} set to ${nextStatus}`, "info");
    setActiveActionId(null);
  };

  const handleDelete = (id: string) => {
    if (!window.confirm("Are you sure you want to delete this mission type?")) return;
    const filtered = types.filter((t) => t.id !== id);
    saveTypes(filtered);
    toast("Deleted", "Mission type removed.", "success");
    setActiveActionId(null);
  };

  // Filtered types
  const filteredTypes = useMemo(() => {
    const term = search.toLowerCase().trim();
    return types.filter((t) => {
      const matchesSearch =
        !term ||
        (t.code || "").toLowerCase().includes(term) ||
        (t.name || "").toLowerCase().includes(term) ||
        (t.remark || t.description || "").toLowerCase().includes(term);

      const isCurrentActive = (t.status || "").toLowerCase() === "active";
      let matchesStatus = true;
      if (statusFilter === "active") matchesStatus = isCurrentActive;
      else if (statusFilter === "disabled") matchesStatus = !isCurrentActive;

      return matchesSearch && matchesStatus;
    });
  }, [types, search, statusFilter]);

  if (!permsLoading && !isAdmin && !isSuperAdmin) {
    return (
      <div className="min-h-screen bg-[#f8fafc] dark:bg-slate-950 p-6 font-sans">
        <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md mx-auto text-center space-y-3 shadow-sm">
          <i className="ri-shield-keyhole-line text-3xl text-rose-500" />
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Permission Denied</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Only Administrators have permission to modify mission settings.
          </p>
          <Link
            to="/missions"
            className="inline-block px-4 py-2 bg-[#253C7D] text-white text-xs font-semibold rounded cursor-pointer"
          >
            Back to Missions
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 p-4 sm:p-6 lg:p-8 w-full space-y-6 font-sans">
      {/* Top Header matching screenshot */}
      <div className="flex items-center justify-between pb-2">
        <h1 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">
          MISSION TYPE INFO
        </h1>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#0284c7] text-[#0284c7] hover:bg-sky-50 dark:hover:bg-sky-950/40 rounded text-xs font-medium cursor-pointer transition-colors shadow-2xs"
          >
            <i className="ri-add-circle-line text-sm" />
            <span>Add More Mission Type</span>
          </button>

          <button
            type="button"
            onClick={() => navigate("/missions")}
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded text-xs font-medium cursor-pointer transition-colors border border-slate-200 dark:border-slate-700 shadow-2xs"
          >
            <i className="ri-arrow-left-line text-xs" />
            <span>Back</span>
          </button>
        </div>
      </div>

      {/* Filter Bar with Search + Status dropdown */}
      <div className="flex items-center justify-between gap-4 pt-1">
        {/* Search input with square blue search button */}
        <div className="flex items-center max-w-sm w-full">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search..."
            className="flex-1 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-l text-xs focus:outline-none focus:border-sky-500 text-slate-800 dark:text-slate-100"
          />
          <button
            type="button"
            className="px-3 py-1.5 bg-[#253C7D] hover:bg-[#1E3066] text-white rounded-r flex items-center justify-center transition-colors cursor-pointer border border-[#253C7D]"
          >
            <i className="ri-search-line text-xs" />
          </button>
        </div>

        {/* Status Dropdown Filter */}
        <div className="relative" ref={statusDropdownRef}>
          <button
            type="button"
            onClick={() => setIsStatusDropdownOpen((prev) => !prev)}
            className="px-3.5 py-1.5 rounded-full border border-sky-400 text-sky-600 dark:text-sky-400 bg-white dark:bg-slate-900 text-xs font-medium flex items-center gap-1.5 hover:bg-sky-50 dark:hover:bg-slate-800 transition-colors cursor-pointer shadow-2xs"
          >
            <span>
              {statusFilter === "all"
                ? "Status"
                : statusFilter === "active"
                ? "Active"
                : "Disabled"}
            </span>
            <i className={`ri-arrow-down-s-line text-xs transition-transform duration-150 ${isStatusDropdownOpen ? "rotate-180" : ""}`} />
          </button>

          {isStatusDropdownOpen && (
            <div className="absolute right-0 top-full mt-1 w-32 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md shadow-xl py-1 z-50 animate-in fade-in zoom-in-95 duration-100 text-xs">
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("all");
                  setIsStatusDropdownOpen(false);
                }}
                className={`w-full text-left px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer ${
                  statusFilter === "all" ? "text-sky-600 font-bold" : "text-slate-700 dark:text-slate-200"
                }`}
              >
                All Status
              </button>
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("active");
                  setIsStatusDropdownOpen(false);
                }}
                className={`w-full text-left px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer ${
                  statusFilter === "active" ? "text-emerald-600 font-bold" : "text-slate-700 dark:text-slate-200"
                }`}
              >
                Active
              </button>
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("disabled");
                  setIsStatusDropdownOpen(false);
                }}
                className={`w-full text-left px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer ${
                  statusFilter === "disabled" ? "text-amber-600 font-bold" : "text-slate-700 dark:text-slate-200"
                }`}
              >
                Disabled
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Table matching screenshot */}
      <div className="border-t border-slate-200 dark:border-slate-800 overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 font-bold">
              <th className="py-2.5 px-3 w-12 text-center">No.</th>
              <th className="py-2.5 px-3 w-40">Mission Type Code</th>
              <th className="py-2.5 px-4 w-72">Mission Type Name</th>
              <th className="py-2.5 px-4">Remark</th>
              <th className="py-2.5 px-4 w-28 text-left">Status</th>
              <th className="py-2.5 px-3 w-20 text-center"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
            {filteredTypes.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-400 font-medium">
                  No records found
                </td>
              </tr>
            ) : (
              filteredTypes.map((t, idx) => {
                const isActive = (t.status || "").toLowerCase() === "active";
                return (
                  <tr
                    key={t.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-3 text-center text-slate-500 font-medium">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-800 dark:text-slate-100">
                      {t.code || "—"}
                    </td>
                    <td className="py-3 px-4 font-normal text-slate-800 dark:text-slate-100">
                      {t.name}
                    </td>
                    <td className="py-3 px-4 text-slate-500 dark:text-slate-400 font-normal">
                      {t.remark || t.description || "—"}
                    </td>
                    <td className="py-3 px-4">
                      {isActive ? (
                        <span className="inline-block px-2.5 py-0.5 rounded text-[11px] font-bold text-white bg-[#10b981] shadow-2xs">
                          Active
                        </span>
                      ) : (
                        <span className="inline-block px-2.5 py-0.5 rounded text-[11px] font-bold text-white bg-[#f59e0b] shadow-2xs">
                          Disabled
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center relative">
                      <div className="relative inline-block text-left" ref={activeActionId === t.id ? actionMenuRef : null}>
                        <button
                          type="button"
                          onClick={() => setActiveActionId(activeActionId === t.id ? null : t.id)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-sky-400 text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer transition-colors shadow-2xs"
                        >
                          <i className="ri-settings-3-line text-xs" />
                          <i className="ri-arrow-down-s-line text-[10px]" />
                        </button>

                        {/* Actions Menu */}
                        {activeActionId === t.id && (
                          <div className="absolute right-0 top-full mt-1 w-32 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md shadow-xl py-1 z-50 animate-in fade-in zoom-in-95 duration-100 text-xs">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveActionId(null);
                                handleOpenEdit(t);
                              }}
                              className="w-full text-left px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center gap-2 cursor-pointer font-medium"
                            >
                              <i className="ri-edit-line text-sky-600 text-xs" />
                              <span>Edit</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleToggleStatus(t)}
                              className="w-full text-left px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center gap-2 cursor-pointer font-medium"
                            >
                              <i
                                className={`text-xs ${
                                  isActive ? "ri-pause-circle-line text-amber-500" : "ri-play-circle-line text-emerald-500"
                                }`}
                              />
                              <span>{isActive ? "Disable" : "Enable"}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDelete(t.id)}
                              className="w-full text-left px-3 py-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 flex items-center gap-2 cursor-pointer font-medium border-t border-slate-100 dark:border-slate-700"
                            >
                              <i className="ri-delete-bin-line text-xs" />
                              <span>Delete</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Mission Type Modal */}
      {modalOpen && createPortal(
        <div
          onClick={() => setModalOpen(false)}
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
          style={{ background: "rgba(15, 23, 42, 0.55)", backdropFilter: "blur(6px)" }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-6 text-xs animate-in zoom-in-95 duration-150"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {editingType ? "Edit Mission Type" : "Add Mission Type"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <i className="ri-close-line text-base" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Mission Type Code <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. PRO, CLO, OBT"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded text-xs focus:outline-none focus:border-sky-500 uppercase font-mono"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Mission Type Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Mission in Province, ចុះបេសកកម្ម"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded text-xs focus:outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Remark
                </label>
                <textarea
                  rows={3}
                  placeholder="Explain when this mission type applies..."
                  value={remark}
                  onChange={(e) => setRemark(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded text-xs focus:outline-none focus:border-sky-500 resize-y"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Status
                </label>
                <div className="flex items-center gap-4 pt-1">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="status"
                      value="Active"
                      checked={status === "Active"}
                      onChange={() => setStatus("Active")}
                      className="text-emerald-600 focus:ring-emerald-500"
                    />
                    <span className="font-medium text-slate-700 dark:text-slate-300">Active</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="status"
                      value="Disabled"
                      checked={status === "Disabled"}
                      onChange={() => setStatus("Disabled")}
                      className="text-amber-600 focus:ring-amber-500"
                    />
                    <span className="font-medium text-slate-700 dark:text-slate-300">Disabled</span>
                  </label>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 dark:border-slate-700 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#253C7D] hover:bg-[#1E3066] text-white rounded font-medium transition-colors cursor-pointer shadow-xs"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

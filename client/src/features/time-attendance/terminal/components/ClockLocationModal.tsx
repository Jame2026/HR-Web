import React, { useState, useEffect } from "react";
import type { ClockLocation } from "../types";

export interface ClockLocationFormState {
  branch_id: string;
  name: string;
  address: string;
  city: string;
  latitude: string;
  longitude: string;
  geofence_radius_m: string;
  site_type: string;
  status: string;
}

interface ClockLocationModalProps {
  isOpen: boolean;
  editingLocation: ClockLocation | null;
  branches: { id: string; name: string }[];
  defaultBranchId?: string;
  saving: boolean;
  onClose: () => void;
  onSubmit: (form: ClockLocationFormState) => void;
}

export function ClockLocationModal({
  isOpen,
  editingLocation,
  branches,
  defaultBranchId,
  saving,
  onClose,
  onSubmit,
}: ClockLocationModalProps) {
  const [form, setForm] = useState<ClockLocationFormState>({
    branch_id: "",
    name: "",
    address: "",
    city: "Phnom Penh",
    latitude: "",
    longitude: "",
    geofence_radius_m: "100",
    site_type: "Office",
    status: "active",
  });

  useEffect(() => {
    if (editingLocation) {
      setForm({
        branch_id: editingLocation.branch_id || branches[0]?.id || "",
        name: editingLocation.name || "",
        address: editingLocation.address || "",
        city: editingLocation.city || "Phnom Penh",
        latitude: editingLocation.latitude != null ? String(editingLocation.latitude) : "",
        longitude: editingLocation.longitude != null ? String(editingLocation.longitude) : "",
        geofence_radius_m: String(editingLocation.geofence_radius_m || 100),
        site_type: editingLocation.site_type || "Office",
        status: editingLocation.status || "active",
      });
    } else {
      setForm({
        branch_id: defaultBranchId && defaultBranchId !== "all" ? defaultBranchId : branches[0]?.id || "",
        name: "",
        address: "",
        city: "Phnom Penh",
        latitude: "",
        longitude: "",
        geofence_radius_m: "100",
        site_type: "Office",
        status: "active",
      });
    }
  }, [editingLocation, isOpen, branches, defaultBranchId]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    onSubmit(form);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800 shadow-xl max-w-lg w-full overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <i className="ri-map-pin-2-line text-lg" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                {editingLocation ? "Edit Clock Location" : "Add New Clock Location"}
              </h3>
              <p className="text-[11px] text-gray-400">Configure geofence coordinates and BU assignment</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
          >
            <i className="ri-close-line text-base" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs">
          {/* Location Name & BU */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 dark:text-slate-300 mb-1">
                Location Name *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Main Entrance Gate"
                className="w-full px-3 py-2 border border-gray-200 dark:border-slate-700 rounded-lg bg-gray-50 dark:bg-slate-800 dark:text-white focus:outline-none focus:border-[#253C7D]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-gray-700 dark:text-slate-300 mb-1">
                Assigned BU *
              </label>
              <select
                value={form.branch_id}
                onChange={(e) => setForm({ ...form, branch_id: e.target.value })}
                className="w-full px-3 py-2 border border-gray-200 dark:border-slate-700 rounded-lg bg-gray-50 dark:bg-slate-800 dark:text-white focus:outline-none focus:border-[#253C7D] cursor-pointer"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Site Type & Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 dark:text-slate-300 mb-1">
                Site Type
              </label>
              <select
                value={form.site_type}
                onChange={(e) => setForm({ ...form, site_type: e.target.value })}
                className="w-full px-3 py-2 border border-gray-200 dark:border-slate-700 rounded-lg bg-gray-50 dark:bg-slate-800 dark:text-white focus:outline-none cursor-pointer"
              >
                <option value="Office">Office</option>
                <option value="Store">Store / Branch</option>
                <option value="Warehouse">Warehouse</option>
                <option value="Factory">Factory</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-gray-700 dark:text-slate-300 mb-1">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full px-3 py-2 border border-gray-200 dark:border-slate-700 rounded-lg bg-gray-50 dark:bg-slate-800 dark:text-white focus:outline-none cursor-pointer"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          {/* Address & City */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-gray-700 dark:text-slate-300 mb-1">
                Street Address
              </label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="e.g. Russian Blvd, Sangkat Teuk Thla"
                className="w-full px-3 py-2 border border-gray-200 dark:border-slate-700 rounded-lg bg-gray-50 dark:bg-slate-800 dark:text-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-gray-700 dark:text-slate-300 mb-1">
                City / Province
              </label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                placeholder="Phnom Penh"
                className="w-full px-3 py-2 border border-gray-200 dark:border-slate-700 rounded-lg bg-gray-50 dark:bg-slate-800 dark:text-white focus:outline-none"
              />
            </div>
          </div>

          {/* GPS Coordinates & Geofence Radius */}
          <div className="p-3 bg-gray-50 dark:bg-slate-800/60 rounded-xl border border-gray-100 dark:border-slate-700 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-gray-700 dark:text-slate-300 flex items-center gap-1">
                <i className="ri-radar-line text-[#1976D2]" /> Geofence &amp; GPS Setup
              </span>
              <span className="text-[10px] text-gray-400">Optional for Mobile Punch</span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] text-gray-500 mb-0.5">Latitude</label>
                <input
                  type="text"
                  value={form.latitude}
                  onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                  placeholder="e.g. 11.5564"
                  className="w-full px-2 py-1.5 border border-gray-200 dark:border-slate-600 rounded text-xs bg-white dark:bg-slate-900 font-mono"
                />
              </div>

              <div>
                <label className="block text-[10px] text-gray-500 mb-0.5">Longitude</label>
                <input
                  type="text"
                  value={form.longitude}
                  onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                  placeholder="e.g. 104.9282"
                  className="w-full px-2 py-1.5 border border-gray-200 dark:border-slate-600 rounded text-xs bg-white dark:bg-slate-900 font-mono"
                />
              </div>

              <div>
                <label className="block text-[10px] text-gray-500 mb-0.5">Radius (m)</label>
                <input
                  type="number"
                  value={form.geofence_radius_m}
                  onChange={(e) => setForm({ ...form, geofence_radius_m: e.target.value })}
                  placeholder="100"
                  className="w-full px-2 py-1.5 border border-gray-200 dark:border-slate-600 rounded text-xs bg-white dark:bg-slate-900 font-mono"
                />
              </div>
            </div>
          </div>

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-200 dark:border-slate-700 text-gray-600 dark:text-slate-400 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 bg-[#1976D2] hover:bg-[#1565C0] text-white font-semibold rounded-lg shadow-sm transition-colors cursor-pointer disabled:opacity-50"
            >
              {saving ? "Saving..." : editingLocation ? "Save Changes" : "Create Location"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}


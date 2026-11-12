import React from "react";
import type { MissionTypeOption } from "../../types";

interface MissionTypeFormModalProps {
  isOpen: boolean;
  editingType: MissionTypeOption | null;
  code: string;
  setCode: (val: string) => void;
  name: string;
  setName: (val: string) => void;
  remark: string;
  setRemark: (val: string) => void;
  status: "Active" | "Disabled";
  setStatus: (val: "Active" | "Disabled") => void;
  onClose: () => void;
  onSave: (e: React.FormEvent) => void;
}

export const MissionTypeFormModal: React.FC<MissionTypeFormModalProps> = ({
  isOpen,
  editingType,
  code,
  setCode,
  name,
  setName,
  remark,
  setRemark,
  status,
  setStatus,
  onClose,
  onSave,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full overflow-hidden text-xs animate-in fade-in-50">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
            {editingType ? "Edit Mission Type" : "Add New Mission Type"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <i className="ri-close-line text-base" />
          </button>
        </div>

        <form onSubmit={onSave} className="p-5 space-y-4">
          <div>
            <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
              Code
            </label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g. OBT, TRN, MTG"
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-xs focus:outline-none focus:border-sky-500 font-mono text-slate-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
              Mission Type Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Official Business Trip"
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-xs focus:outline-none focus:border-sky-500 text-slate-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
              Remark / Description
            </label>
            <textarea
              rows={3}
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              placeholder="Provide context on when this mission type applies..."
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-xs focus:outline-none focus:border-sky-500 text-slate-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
              Status
            </label>
            <div className="flex items-center gap-4 pt-1">
              <label className="inline-flex items-center gap-2 cursor-pointer text-xs">
                <input
                  type="radio"
                  name="status"
                  value="Active"
                  checked={status === "Active"}
                  onChange={() => setStatus("Active")}
                  className="text-sky-600 focus:ring-sky-500"
                />
                <span className="font-medium text-emerald-600 dark:text-emerald-400">Active</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer text-xs">
                <input
                  type="radio"
                  name="status"
                  value="Disabled"
                  checked={status === "Disabled"}
                  onChange={() => setStatus("Disabled")}
                  className="text-sky-600 focus:ring-sky-500"
                />
                <span className="font-medium text-rose-500 dark:text-rose-400">Disabled</span>
              </label>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-md bg-[#253C7D] hover:bg-[#1E3066] text-white font-medium shadow-2xs"
            >
              {editingType ? "Update" : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};


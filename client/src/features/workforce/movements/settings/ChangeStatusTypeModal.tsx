import React, { useState, useEffect } from "react";
import type { ChangeStatusTypeItem } from "./types";

interface ChangeStatusTypeModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingItem: ChangeStatusTypeItem | null;
  onSave: (item: Partial<ChangeStatusTypeItem> & { name: string }) => Promise<boolean>;
  saving: boolean;
}

export function ChangeStatusTypeModal({
  isOpen,
  onClose,
  editingItem,
  onSave,
  saving,
}: ChangeStatusTypeModalProps) {
  const [name, setName] = useState("");
  const [changeContract, setChangeContract] = useState(false);
  const [status, setStatus] = useState<"active" | "inactive">("active");

  useEffect(() => {
    if (editingItem) {
      setName(editingItem.name);
      setChangeContract(Boolean(editingItem.change_contract));
      setStatus(editingItem.status || "active");
    } else {
      setName("");
      setChangeContract(false);
      setStatus("active");
    }
  }, [editingItem, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const ok = await onSave({
      id: editingItem?.id,
      name: name.trim(),
      change_contract: changeContract,
      status,
    });
    if (ok) onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs font-sans">
      <div className="bg-white dark:bg-slate-900 rounded-xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 animate-in zoom-in-95">
        <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-4 pb-2 border-b border-gray-100 dark:border-slate-800">
          {editingItem ? "Edit Change Status Type" : "New Change Status Type"}
        </h4>
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="font-medium text-slate-700 dark:text-slate-300 block mb-1">
              Type Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Promotion, Allowance Adjustment (+)"
              className="w-full px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-none focus:border-[#2196F3]"
            />
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            <input
              type="checkbox"
              id="changeContractCheckbox"
              checked={changeContract}
              onChange={(e) => setChangeContract(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300 text-[#1976D2] focus:ring-0 cursor-pointer accent-[#1976D2]"
            />
            <label
              htmlFor="changeContractCheckbox"
              className="text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer select-none"
            >
              Change Contract (Flags contract updates)
            </label>
          </div>

          <div>
            <label className="font-medium text-slate-700 dark:text-slate-300 block mb-1">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as "active" | "inactive")}
              className="w-full px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-none focus:border-[#2196F3] cursor-pointer"
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-gray-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 font-semibold text-white bg-[#2196F3] hover:bg-[#1976D2] rounded shadow-2xs disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}


import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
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
  const [code, setCode] = useState("");
  const [remark, setRemark] = useState("");
  const [changeContract, setChangeContract] = useState(false);
  const [status, setStatus] = useState<"active" | "inactive">("active");

  useEffect(() => {
    if (editingItem) {
      setName(editingItem.name);
      setCode(editingItem.code || "");
      setRemark(editingItem.remark || "");
      setChangeContract(Boolean(editingItem.change_contract));
      setStatus(editingItem.status || "active");
    } else {
      setName("");
      setCode("");
      setRemark("");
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
      code: code.trim() || null,
      remark: remark.trim() || null,
      change_contract: changeContract,
      status,
    });
    if (ok) onClose();
  };

  return createPortal(
    <div
      onClick={() => !saving && onClose()}
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 font-sans"
      style={{ background: "rgba(15, 23, 42, 0.55)", backdropFilter: "blur(6px)" }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150"
      >
        <div className="px-6 py-3.5 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-xs font-bold text-[#0284c7] tracking-wider uppercase">
            CHANGE STATUS TYPE
          </h2>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-[140px_1fr] items-center gap-4">
            <label className="text-right text-xs font-medium text-slate-700 dark:text-slate-300">
              Status Type Code
            </label>
            <input
              type="text"
              placeholder="Status Type Code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="w-full h-8 px-3 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7]/20 outline-none text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
            />
          </div>

          <div className="grid grid-cols-[140px_1fr] items-center gap-4">
            <label className="text-right text-xs font-medium text-slate-700 dark:text-slate-300">
              Status Type Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="Status Type Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-8 px-3 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7]/20 outline-none text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
            />
          </div>

          <div className="grid grid-cols-[140px_1fr] items-center gap-4">
            <label className="text-right text-xs font-medium text-slate-700 dark:text-slate-300">
              Change Contract
            </label>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="changeContractField"
                checked={changeContract}
                onChange={(e) => setChangeContract(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-[#0284c7] focus:ring-0 cursor-pointer accent-[#0284c7]"
              />
              <label
                htmlFor="changeContractField"
                className="text-xs text-slate-600 dark:text-slate-400 cursor-pointer select-none"
              >
                Change Contract (Flags contract updates)
              </label>
            </div>
          </div>

          <div className="grid grid-cols-[140px_1fr] items-center gap-4">
            <label className="text-right text-xs font-medium text-slate-700 dark:text-slate-300">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as "active" | "inactive")}
              className="w-full h-8 px-3 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded focus:border-[#0284c7] outline-none text-slate-800 dark:text-slate-100 cursor-pointer"
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          <div className="grid grid-cols-[140px_1fr] items-start gap-4">
            <label className="text-right text-xs font-medium text-slate-700 dark:text-slate-300 pt-1.5">
              Remark
            </label>
            <textarea
              rows={3}
              placeholder="Remark"
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              className="w-full p-2.5 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7]/20 outline-none text-slate-800 dark:text-slate-100 placeholder:text-slate-400 resize-y"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-[#0284c7] hover:bg-sky-700 rounded transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
            >
              {saving ? (
                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <i className="ri-checkbox-circle-fill text-xs" />
              )}
              <span>Done</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700 rounded transition-colors cursor-pointer"
            >
              <i className="ri-close-line text-xs font-bold" />
              <span>Cancel</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

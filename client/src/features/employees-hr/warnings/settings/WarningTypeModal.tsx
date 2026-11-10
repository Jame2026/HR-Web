import React, { memo, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import type { WarningTypeSetting, WarningTypeFormData } from "./types";
import { DEFAULT_WARNING_TYPE_FORM } from "./types";

interface WarningTypeModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingItem: WarningTypeSetting | null;
  onSave: (id: string | undefined, form: WarningTypeFormData) => Promise<boolean>;
  saving: boolean;
  itemCount: number;
}

export const WarningTypeModal = memo(function WarningTypeModal({
  isOpen,
  onClose,
  editingItem,
  onSave,
  saving,
  itemCount,
}: WarningTypeModalProps) {
  const [form, setForm] = useState<WarningTypeFormData>(DEFAULT_WARNING_TYPE_FORM);

  useEffect(() => {
    if (editingItem) {
      setForm({
        name: editingItem.name,
        alert_days_after: editingItem.alert_days_after || 0,
        stop_alert_days: editingItem.stop_alert_days || 0,
        remark: editingItem.remark || "",
        status: editingItem.status || "active",
        display_order: editingItem.display_order ?? itemCount + 1,
      });
    } else {
      setForm({
        ...DEFAULT_WARNING_TYPE_FORM,
        display_order: itemCount + 1,
      });
    }
  }, [editingItem, itemCount, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const ok = await onSave(editingItem?.id, form);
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
            WARNING TYPE
          </h2>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-[160px_1fr] items-center gap-4">
            <label className="text-right text-xs font-medium text-slate-700 dark:text-slate-300">
              Warning Type Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="Warning Type Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full h-8 px-3 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7]/20 outline-none text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
            />
          </div>

          <div className="grid grid-cols-[160px_1fr] items-center gap-4">
            <label className="text-right text-xs font-medium text-slate-700 dark:text-slate-300">
              Alert Day After Warning(day)
            </label>
            <input
              type="number"
              min={0}
              value={form.alert_days_after}
              onChange={(e) => setForm({ ...form, alert_days_after: parseInt(e.target.value, 10) || 0 })}
              className="w-full h-8 px-3 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7]/20 outline-none text-slate-800 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-[160px_1fr] items-center gap-4">
            <label className="text-right text-xs font-medium text-slate-700 dark:text-slate-300">
              Stop Alert After Alert Day(day)
            </label>
            <input
              type="number"
              min={0}
              value={form.stop_alert_days}
              onChange={(e) => setForm({ ...form, stop_alert_days: parseInt(e.target.value, 10) || 0 })}
              className="w-full h-8 px-3 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7]/20 outline-none text-slate-800 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-[160px_1fr] items-center gap-4">
            <label className="text-right text-xs font-medium text-slate-700 dark:text-slate-300">
              Status
            </label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as "active" | "inactive" })}
              className="w-full h-8 px-3 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded focus:border-[#0284c7] outline-none text-slate-800 dark:text-slate-100 cursor-pointer"
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          <div className="grid grid-cols-[160px_1fr] items-start gap-4">
            <label className="text-right text-xs font-medium text-slate-700 dark:text-slate-300 pt-1.5">
              Remark
            </label>
            <textarea
              rows={3}
              placeholder="Remark"
              value={form.remark}
              onChange={(e) => setForm({ ...form, remark: e.target.value })}
              className="w-full p-2.5 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7]/20 outline-none text-slate-800 dark:text-slate-100 placeholder:text-slate-400 resize-y"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="submit"
              disabled={saving || !form.name.trim()}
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
});

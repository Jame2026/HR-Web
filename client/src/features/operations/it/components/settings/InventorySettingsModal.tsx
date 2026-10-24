import React, { memo } from "react";
import { createPortal } from "react-dom";
import type { SettingsTabType } from "./types";

interface InventorySettingsModalProps {
  isOpen: boolean;
  activeTab: SettingsTabType;
  formName: string;
  setFormName: (val: string) => void;
  formRemark: string;
  setFormRemark: (val: string) => void;
  onSave: (e: React.FormEvent) => void;
  onClose: () => void;
}

export const InventorySettingsModal = memo(function InventorySettingsModal({
  isOpen,
  activeTab,
  formName,
  setFormName,
  formRemark,
  setFormRemark,
  onSave,
  onClose,
}: InventorySettingsModalProps) {
  if (!isOpen || typeof document === "undefined") return null;

  const title = activeTab === "locations" ? "LOCATION" : "CONDITION";
  const nameLabel = activeTab === "locations" ? "Location Name" : "Condition Name";

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="relative w-full max-w-lg bg-white rounded-md shadow-2xl border border-gray-200 overflow-hidden animate-cover-down">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-gray-100 bg-white">
          <h2 className="text-xs font-bold text-[#3498db] tracking-wider uppercase">
            {title}
          </h2>
        </div>

        <form onSubmit={onSave} className="p-6 space-y-4 bg-white">
          {/* Field: Name */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
            <label className="sm:col-span-4 text-xs font-medium text-gray-700 sm:text-right pr-1">
              {nameLabel} <span className="text-red-500">*</span>
            </label>
            <div className="sm:col-span-8">
              <input
                type="text"
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder={nameLabel}
                className="w-full px-3 py-1.5 rounded border border-gray-300 text-xs text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#3498db] bg-white transition-colors"
                autoFocus
              />
            </div>
          </div>

          {/* Field: Remark */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
            <label className="sm:col-span-4 text-xs font-medium text-gray-700 sm:text-right pr-1 pt-1.5">
              Remark
            </label>
            <div className="sm:col-span-8">
              <textarea
                rows={3}
                value={formRemark}
                onChange={(e) => setFormRemark(e.target.value)}
                placeholder="Remark"
                className="w-full px-3 py-1.5 rounded border border-gray-300 text-xs text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#3498db] bg-white resize-y transition-colors"
              />
            </div>
          </div>

          {/* Footer Buttons: Done and Cancel */}
          <div className="pt-4 mt-6 border-t border-gray-100 flex items-center justify-end gap-2.5">
            <button
              type="submit"
              className="px-4 py-1.5 rounded bg-[#3498db] hover:bg-[#2980b9] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors shadow-none"
            >
              <i className="ri-checkbox-circle-fill text-xs" />
              <span>Done</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors shadow-none"
            >
              <i className="ri-close-fill text-xs text-gray-800" />
              <span>Cancel</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
});

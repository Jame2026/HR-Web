import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useEffect } from "react";
import type { EmployeeRateItemSetting } from "../../types";

interface RateItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingItem: EmployeeRateItemSetting | null;
  onSave: (item: Partial<EmployeeRateItemSetting> & { name: string }) => Promise<boolean>;
  saving: boolean;
}

export function RateItemModal({
  isOpen,
  onClose,
  editingItem,
  onSave,
  saving,
}: RateItemModalProps) {
  const $ui = useAppUiText();
  const [name, setName] = useState("");
  const [amount, setAmount] = useState(0);
  const [remark, setRemark] = useState("");
  const [status, setStatus] = useState<"active" | "inactive">("active");

  useEffect(() => {
    if (editingItem) {
      setName(editingItem.name);
      setAmount(editingItem.default_amount || 0);
      setRemark(editingItem.remark || "");
      setStatus(editingItem.status || "active");
    } else {
      setName("");
      setAmount(0);
      setRemark("");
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
      default_amount: amount,
      remark: remark.trim(),
      status,
    });
    if (ok) onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs font-sans">
      <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-2xl border border-border animate-in zoom-in-95">
        <h4 className="text-sm font-semibold text-foreground mb-4 pb-2 border-b border-border">
          {editingItem ? $ui("Edit Rate Item") : $ui("New Rate Item")}
        </h4>
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="font-medium text-foreground block mb-1">{$ui("Item Name")}<span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={$ui("e.g. Gasoline, Attendance")}
              className="w-full px-3 py-1.5 border border-input rounded bg-white text-foreground focus:outline-none focus:border-[#2196F3]"
            />
          </div>

          <div>
            <label className="font-medium text-foreground block mb-1">{$ui("Default Amount ($)")}</label>
            <input
              type="number"
              min={0}
              step="any"
              value={amount}
              onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
              className="w-full px-3 py-1.5 border border-input rounded bg-white text-foreground focus:outline-none focus:border-[#2196F3]"
            />
          </div>

          <div>
            <label className="font-medium text-foreground block mb-1">{$ui("Remark")}</label>
            <textarea
              rows={3}
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              placeholder={$ui("Notes or conditions...")}
              className="w-full px-3 py-1.5 border border-input rounded bg-white text-foreground focus:outline-none focus:border-[#2196F3]"
            />
          </div>

          <div>
            <label className="font-medium text-foreground block mb-1">{$ui("Status")}</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as "active" | "inactive")}
              className="w-full px-3 py-1.5 border border-input rounded bg-white text-foreground focus:outline-none focus:border-[#2196F3] cursor-pointer"
            >
              <option value="active">{$ui("Active")}</option>
              <option value="inactive">{$ui("Inactive")}</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 font-medium text-foreground hover:bg-accent rounded cursor-pointer"
            >{$ui("Cancel")}</button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 font-semibold text-white bg-[#2196F3] hover:bg-[#1976D2] rounded shadow-2xs disabled:opacity-50 cursor-pointer"
            >
              {saving ? $ui("Saving...") : $ui("Save Item")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}


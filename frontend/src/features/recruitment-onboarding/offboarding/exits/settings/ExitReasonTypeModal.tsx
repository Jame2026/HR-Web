import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import type { ExitReasonTypeSetting, SettingFormData } from "./types";
import { DEFAULT_SETTING_FORM } from "./types";

interface ExitReasonTypeModalProps {
  isOpen: boolean;
  onClose: () => void;
  editing: ExitReasonTypeSetting | null;
  saving: boolean;
  onSave: (id: string | null, form: SettingFormData) => Promise<boolean>;
}

export const ExitReasonTypeModal = memo(function ExitReasonTypeModal({
  isOpen,
  onClose,
  editing,
  saving,
  onSave,
}: ExitReasonTypeModalProps) {
  const $ui = useAppUiText();
  const [form, setForm] = useState<SettingFormData>(DEFAULT_SETTING_FORM);

  useEffect(() => {
    if (editing) {
      setForm({
        name: editing.name,
        code: editing.code || "",
        remark: editing.remark || "",
        status: editing.status,
        display_order: editing.display_order,
      });
    } else {
      setForm(DEFAULT_SETTING_FORM);
    }
  }, [editing, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const ok = await onSave(editing ? editing.id : null, form);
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
        className="bg-white border border-border rounded-lg shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150"
      >
        <div className="px-6 py-3.5 border-b border-border">
          <h2 className="text-xs font-bold text-[#0284c7] tracking-wider uppercase">{$ui("REASON TYPE")}</h2>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-[140px_1fr] items-center gap-4">
            <label className="text-right text-xs font-medium text-foreground">{$ui("Reason Type Code")}<span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder={$ui("Reason Type Code")}
              value={form.code || ""}
              onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))}
              className="w-full h-8 px-3 text-xs bg-white border border-input rounded focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7]/20 outline-none text-foreground placeholder:text-muted-foreground"
            />
          </div>

          <div className="grid grid-cols-[140px_1fr] items-center gap-4">
            <label className="text-right text-xs font-medium text-foreground">{$ui("Reason Type Name")}<span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder={$ui("Reason Type Name")}
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              className="w-full h-8 px-3 text-xs bg-white border border-input rounded focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7]/20 outline-none text-foreground placeholder:text-muted-foreground"
            />
          </div>

          <div className="grid grid-cols-[140px_1fr] items-start gap-4">
            <label className="text-right text-xs font-medium text-foreground pt-1.5">{$ui("Remark")}</label>
            <textarea
              rows={3}
              placeholder={$ui("Remark")}
              value={form.remark || ""}
              onChange={(e) => setForm((p) => ({ ...p, remark: e.target.value }))}
              className="w-full p-2.5 text-xs bg-white border border-input rounded focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7]/20 outline-none text-foreground placeholder:text-muted-foreground resize-y"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-border">
            <button
              type="submit"
              disabled={saving || !form.name.trim() || !form.code?.trim()}
              className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-[#0284c7] hover:bg-sky-700 rounded transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
            >
              {saving ? (
                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <i className="ri-checkbox-circle-fill text-xs" />
              )}
              <span>{$ui("Done")}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-foreground bg-white border border-input hover:bg-accent rounded transition-colors cursor-pointer"
            >
              <i className="ri-close-line text-xs font-bold" />
              <span>{$ui("Cancel")}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
});

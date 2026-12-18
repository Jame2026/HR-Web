import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { memo, useState } from "react";
import { useOvertimeTypes } from "../../hooks/useOvertimeTypes";
import * as Dialog from "@radix-ui/react-dialog";
import { saveAttendanceSetting } from "../../services/attendanceSettingsService";
import { toast } from "@/components/Toast";
import { OvertimeTypeForm, type OvertimeTypeEntry } from "./OvertimeTypeForm";
import { OvertimeTypeRow } from "./OvertimeTypeRow";

export type { OvertimeTypeEntry };

interface OvertimeSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  canManage?: boolean;
}

const EMPTY_TYPE: OvertimeTypeEntry = { code: "", name: "", rate: 1.5, remark: "" };

export const OvertimeSettingsModal = memo(function OvertimeSettingsModal({
  isOpen,
  onClose,
  canManage = true,
}: OvertimeSettingsModalProps) {
  const $ui = useAppUiText();
  const { types, setTypes, failed } = useOvertimeTypes(isOpen);
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [form, setForm] = useState<OvertimeTypeEntry>(EMPTY_TYPE);
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;
  if (!types) {
    return (
      <div role="status" className="flex items-center gap-3 text-sm">
        {failed ? $ui("An unexpected error occurred.") : $ui("Loading...")}
        <button type="button" className="rounded-lg border px-3 py-2" onClick={onClose}>{$ui("Cancel")}</button>
      </div>
    );
  }

  const handleAdd = () => {
    setForm(EMPTY_TYPE);
    setEditIndex(-1);
  };

  const handleEdit = (i: number) => {
    setForm({ ...types[i] });
    setEditIndex(i);
  };

  const handleCancelForm = () => {
    setEditIndex(null);
    setForm(EMPTY_TYPE);
  };

  const handleSaveEntry = () => {
    if (!form.code.trim() || !form.name.trim()) {
      toast(appUiText("Error"), appUiText("Code and Name are required"), "error");
      return;
    }
    if (types.some((type, index) => index !== editIndex &&
      (type.code === form.code.trim() || type.name === form.name.trim()))) {
      toast(appUiText("Error"), appUiText("Already exists"), "error");
      return;
    }
    const entry = { ...form, code: form.code.trim(), name: form.name.trim() };
    if (editIndex === -1) {
      setTypes((prev) => [...prev, entry]);
    } else if (editIndex !== null) {
      setTypes((prev) => prev.map((t, i) => (i === editIndex ? entry : t)));
    }
    setEditIndex(null);
    setForm(EMPTY_TYPE);
  };

  const handleDelete = (i: number) => {
    setTypes((prev) => prev.filter((_, idx) => idx !== i));
  };

  const handleSaveAll = () => {
    if (!canManage || saving || !types.length || editIndex !== null) return;
    setSaving(true);
    saveAttendanceSetting("overtime_types", types).then(() => {
      toast(appUiText("Success"), appUiText("Overtime types saved successfully"), "success");
      onClose();
    }).catch(err => {
      toast(appUiText("Error"), err.message || appUiText("Failed to save"), "error");
    }).finally(() => setSaving(false));
  };

  return (
    <Dialog.Root open onOpenChange={open => { if (!open && !saving) onClose(); }}>
      <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/50" />
      <Dialog.Content aria-describedby={undefined} className="fixed left-1/2 top-1/2 z-[61] -translate-x-1/2 -translate-y-1/2 bg-card w-[calc(100%-2rem)] max-w-xl rounded-2xl shadow-2xl border border-border overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary dark:bg-sky-950/60 dark:text-sky-300 flex items-center justify-center">
              <i className="ri-settings-3-line text-lg" />
            </div>
            <div>
              <Dialog.Title className="text-sm font-bold text-foreground">{$ui("Overtime Type")}</Dialog.Title>
              <p className="text-[11px] text-muted-foreground">{$ui("Manage overtime types, rates and codes")}</p>
            </div>
          </div>
          <button type="button" aria-label={$ui("Close")} disabled={saving} onClick={onClose} className="text-muted-foreground hover:text-foreground dark:hover:text-slate-200 cursor-pointer p-1">
            <i className="ri-close-line text-xl" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1">
          {editIndex !== null && (
            <OvertimeTypeForm
              isNew={editIndex === -1}
              form={form}
              setForm={setForm}
              onSave={handleSaveEntry}
              onCancel={handleCancelForm}
            />
          )}

          {/* Types Table */}
          <div className="p-5">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                {types.length}{" "}{$ui("Overtime Type")}{types.length !== 1 ? "s" : ""}
              </p>
              {canManage && !saving && editIndex === null && (
                <button
                  type="button"
                  onClick={handleAdd}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-primary/10 text-primary dark:text-sky-400 rounded-lg text-[11px] font-bold hover:bg-primary/20 cursor-pointer transition-colors"
                >
                  <i className="ri-add-line text-xs" />
                  <span>{$ui("Add Type")}</span>
                </button>
              )}
            </div>

            <div className="space-y-2">
              {types.map((t, i) => (
                <OvertimeTypeRow
                  key={t.code}
                  item={t}
                  index={i}
                  canManage={canManage && !saving}
                  isEditing={editIndex !== null}
                  onEdit={handleEdit}
                  onDelete={handleDelete}
                />
              ))}

              {types.length === 0 && (
                <div className="text-center py-8 text-xs text-muted-foreground">
                  <i className="ri-timer-line text-2xl block mb-2 opacity-40" />
                  <span>{$ui("No overtime types defined. Click \"Add Type\" to create one.")}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-border shrink-0">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="flex items-center gap-1.5 px-4 py-2 border border-input rounded-lg text-xs font-bold text-foreground hover:bg-accent cursor-pointer transition-colors"
          >
            <i className="ri-close-line" />
            <span>{$ui("Cancel")}</span>
          </button>
          {canManage && (
            <button
              type="button"
              onClick={handleSaveAll}
              disabled={saving || !types.length || editIndex !== null}
              className="flex items-center gap-1.5 px-5 py-2 bg-primary hover:bg-primary text-primary-foreground rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              <i className="ri-checkbox-circle-line" />
              <span>{saving ? $ui("Saving...") : $ui("Done")}</span>
            </button>
          )}
        </div>
      </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
});

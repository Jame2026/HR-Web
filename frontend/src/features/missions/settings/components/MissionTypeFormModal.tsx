import { useUiText as useAppUiText } from "@/hooks/useUiText";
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
  onSave: (e: React.SubmitEvent<HTMLFormElement>) => void;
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
  const $ui = useAppUiText();
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 font-sans backdrop-blur-xs">
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-border bg-card text-xs shadow-2xl animate-in fade-in-50">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <h3 className="text-sm font-bold text-foreground">
            {editingType ? $ui("Edit Mission Type") : $ui("Add New Mission Type")}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground dark:hover:text-slate-200 hover:bg-accent"
          >
            <i className="ri-close-line text-base" />
          </button>
        </div>

        <form onSubmit={onSave} className="p-5 space-y-4">
          <div>
            <label className="block text-foreground font-semibold mb-1">{$ui("Code")}</label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder={$ui("e.g. OBT, TRN, MTG")}
              className="w-full rounded-md border border-input bg-muted px-3 py-2 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-foreground font-semibold mb-1">{$ui("Mission Type Name")}<span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={$ui("e.g. Official Business Trip")}
              className="w-full rounded-md border border-input bg-muted px-3 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-foreground font-semibold mb-1">{$ui("Remark / Description")}</label>
            <textarea
              rows={3}
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              placeholder={$ui("Provide context on when this mission type applies...")}
              className="w-full rounded-md border border-input bg-muted px-3 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-foreground font-semibold mb-1">{$ui("Status")}</label>
            <div className="flex items-center gap-4 pt-1">
              <label className="inline-flex items-center gap-2 cursor-pointer text-xs">
                <input
                  type="radio"
                  name="status"
                  value="Active"
                  checked={status === "Active"}
                  onChange={() => setStatus("Active")}
                  className="accent-primary focus:ring-primary"
                />
                <span className="font-medium text-emerald-600 dark:text-emerald-400">{$ui("Active")}</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer text-xs">
                <input
                  type="radio"
                  name="status"
                  value="Disabled"
                  checked={status === "Disabled"}
                  onChange={() => setStatus("Disabled")}
                  className="accent-primary focus:ring-primary"
                />
                <span className="font-medium text-rose-500 dark:text-rose-400">{$ui("Disabled")}</span>
              </label>
            </div>
          </div>

          <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-md border border-input text-foreground hover:bg-accent"
            >{$ui("Cancel")}</button>
            <button
              type="submit"
              className="cursor-pointer rounded-md bg-primary px-4 py-1.5 font-medium text-primary-foreground shadow-2xs transition-colors hover:bg-primary/90"
            >
              {editingType ? $ui("Update") : $ui("Save")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};


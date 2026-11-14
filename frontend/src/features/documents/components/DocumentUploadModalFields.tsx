import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { DocumentFolder, DocFormState } from "../types";

interface DocumentUploadModalFieldsProps {
  form: DocFormState;
  setForm: React.Dispatch<React.SetStateAction<DocFormState>>;
  rootFolders: DocumentFolder[];
  getSubfolders: (parentId: string) => DocumentFolder[];
  onOpenNewFolder: () => void;
}

export const DocumentUploadModalFields = memo(function DocumentUploadModalFields({
  form,
  setForm,
  rootFolders,
  getSubfolders,
  onOpenNewFolder,
}: DocumentUploadModalFieldsProps) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-4">
      {/* Folder Category Select */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">{$ui("Destination Folder")}<span className="text-rose-500">*</span>
          </label>
          <button
            type="button"
            onClick={onOpenNewFolder}
            className="text-[10px] font-bold text-primary hover:underline cursor-pointer"
          >{$ui("+ New Folder")}</button>
        </div>
        <select
          value={form.category}
          onChange={(e) => setForm({ ...form, category: e.target.value })}
          className="w-full px-3.5 py-2 bg-muted border border-border rounded-xl text-xs font-bold text-foreground focus:outline-none focus:border-primary cursor-pointer"
        >
          {rootFolders.map((rf) => {
            const sub = getSubfolders(rf.id);
            if (sub.length > 0) {
              return (
                <optgroup key={rf.id} label={$ui("📁 {{value0}}", { value0: (rf.label) })}>
                  <option value={rf.id}>{$ui(rf.label)}{" "}{$ui("(Top Level)")}</option>
                  {sub.map((sf) => (
                    <option key={sf.id} value={sf.id}>
                      &nbsp;&nbsp;↳ {$ui(sf.label)}
                    </option>
                  ))}
                </optgroup>
              );
            }
            return (
              <option key={rf.id} value={rf.id}>
                📁 {$ui(rf.label)}
              </option>
            );
          })}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">{$ui("Visibility")}</label>
          <select
            value={form.visibility}
            onChange={(e) => setForm({ ...form, visibility: e.target.value as any })}
            className="w-full px-3 py-2 bg-muted border border-border rounded-xl text-xs text-foreground focus:outline-none focus:border-primary cursor-pointer"
          >
            <option value="all">{$ui("🌐 All Employees")}</option>
            <option value="management">{$ui("🔒 Management Only")}</option>
            <option value="confidential">{$ui("🛑 Confidential (HR Only)")}</option>
          </select>
        </div>

        <div>
          <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">{$ui("Version")}</label>
          <input
            type="text"
            value={form.version}
            onChange={(e) => setForm({ ...form, version: e.target.value })}
            placeholder="1.0"
            className="w-full px-3 py-2 bg-muted border border-border rounded-xl text-xs font-medium text-foreground focus:bg-white focus:outline-none focus:border-primary"
          />
        </div>
      </div>

      <div>
        <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">{$ui("Description / Executive Summary")}</label>
        <textarea
          rows={2}
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          placeholder={$ui("Brief description of the document contents and who should review it...")}
          className="w-full p-3 bg-muted border border-border rounded-xl text-xs text-foreground focus:bg-white focus:outline-none focus:border-primary"
        />
      </div>
    </div>
  );
});

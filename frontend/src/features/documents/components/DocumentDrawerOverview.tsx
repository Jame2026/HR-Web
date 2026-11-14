import { getUiLocale } from "@/i18n/locale";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Document, DocumentFolder } from "../types";
import { VISIBILITY_LABELS } from "../constants";
import { cleanFileName } from "../exportUtils";

interface DocumentDrawerOverviewProps {
  selectedDoc: Document;
  folder?: DocumentFolder;
  folders: DocumentFolder[];
  rootFolders: DocumentFolder[];
  canManageDocs: boolean;
  onQuickMoveFolder: (doc: Document, newCategoryId: string) => void;
  onSearchTag: (tag: string) => void;
}

export const DocumentDrawerOverview = memo(function DocumentDrawerOverview({
  selectedDoc,
  folder,
  folders,
  rootFolders,
  canManageDocs,
  onQuickMoveFolder,
  onSearchTag,
}: DocumentDrawerOverviewProps) {
  const $ui = useAppUiText();
  const getSubfolders = (parentId: string) => folders.filter((f) => f.parent_id === parentId);

  return (
    <div className="space-y-4">
      {/* Description */}
      {selectedDoc.description && (
        <div className="p-3.5 bg-muted rounded-2xl border border-border space-y-1">
          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">{$ui("Summary / Scope:")}</span>
          <p className="text-xs text-foreground leading-relaxed whitespace-pre-line">
            {selectedDoc.description}
          </p>
        </div>
      )}

      {/* Metadata Table */}
      <div className="bg-muted rounded-2xl p-4 border border-border space-y-2.5 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground font-medium">{$ui("Attached File:")}</span>
          <span className="font-bold text-foreground truncate max-w-[200px]" title={selectedDoc.file_name}>
            {$ui(cleanFileName(selectedDoc.file_name))}
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-muted-foreground font-medium">{$ui("File Size:")}</span>
          <span className="font-bold text-foreground">
            {selectedDoc.file_size || (selectedDoc.file_size_kb ? $ui("{{value0}} KB", { value0: (selectedDoc.file_size_kb) }) : "—")}
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-muted-foreground font-medium">{$ui("Access Visibility:")}</span>
          <span className="font-bold text-foreground">
            {VISIBILITY_LABELS[selectedDoc.visibility]?.label || selectedDoc.visibility}
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-muted-foreground font-medium">{$ui("Total Downloads:")}</span>
          <span className="font-extrabold text-primary bg-primary/10 px-2 py-0.5 rounded-full text-[11px]">
            {selectedDoc.download_count || 0}{$ui("times")}</span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-muted-foreground font-medium">{$ui("Uploaded By:")}</span>
          <span className="font-bold text-foreground">{selectedDoc.created_by || $ui("Administrator")}</span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-muted-foreground font-medium">{$ui("Created Date:")}</span>
          <span className="font-bold text-foreground">
            {$ui(new Date(selectedDoc.created_at).toLocaleDateString(getUiLocale("en-US"), {
              year: "numeric",
              month: "short",
              day: "numeric",
            }))}
          </span>
        </div>
      </div>

      {/* Tags */}
      {selectedDoc.tags && selectedDoc.tags.length > 0 && (
        <div>
          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">{$ui("Search Tags")}</span>
          <div className="flex items-center gap-1.5 flex-wrap">
            {selectedDoc.tags.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => onSearchTag(t)}
                className="px-2 py-1 bg-muted hover:bg-primary/10 hover:text-primary text-foreground rounded-lg text-[10px] font-bold transition-colors cursor-pointer"
              >
                #{t}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Quick Move Folder */}
      {canManageDocs && (
        <div className="p-3 bg-muted border border-border rounded-2xl space-y-1.5">
          <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">{$ui("Move to Another Folder:")}</label>
          <select
            value={selectedDoc.category}
            onChange={(e) => onQuickMoveFolder(selectedDoc, e.target.value)}
            className="w-full px-2.5 py-1.5 bg-white border border-border rounded-xl text-xs font-semibold text-foreground focus:outline-none focus:border-primary cursor-pointer"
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
      )}
    </div>
  );
});

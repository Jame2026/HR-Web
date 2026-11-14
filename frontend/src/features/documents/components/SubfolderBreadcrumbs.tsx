import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { DocumentFolder } from "../types";

interface SubfolderBreadcrumbsProps {
  activeCategory: string;
  activeFolderObj: DocumentFolder | undefined;
  activeParentFolder: DocumentFolder | null;
  currentSubfolders: DocumentFolder[];
  categoryCounts: Record<string, number>;
  totalFiles: number;
  canManageDocs: boolean;
  onSelectCategory: (cat: string) => void;
  onOpenNewFolder: (parentId?: string) => void;
}

export const SubfolderBreadcrumbs = memo(function SubfolderBreadcrumbs({
  activeCategory,
  activeFolderObj,
  activeParentFolder,
  currentSubfolders,
  categoryCounts,
  totalFiles,
  canManageDocs,
  onSelectCategory,
  onOpenNewFolder,
}: SubfolderBreadcrumbsProps) {
  const $ui = useAppUiText();
  if (activeCategory === "all" || !activeFolderObj) return null;

  return (
    <div className="bg-white rounded-2xl border border-border p-3.5 shadow-2xs space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground flex-wrap">
          <button
            onClick={() => onSelectCategory("all")}
            className="hover:text-primary transition-colors cursor-pointer flex items-center gap-1"
          >
            <i className="ri-folder-line" />{$ui("All Documents")}</button>
          <i className="ri-arrow-right-s-line text-gray-300" />
          {activeFolderObj.parent_id && activeParentFolder && (
            <>
              <button
                onClick={() => onSelectCategory(activeParentFolder.id)}
                className="hover:text-primary transition-colors cursor-pointer"
              >
                {$ui(activeParentFolder.label)}
              </button>
              <i className="ri-arrow-right-s-line text-gray-300" />
            </>
          )}
          <span className="text-foreground font-extrabold flex items-center gap-1.5">
            <span
              className={`w-2.5 h-2.5 rounded-full ${activeFolderObj.bg} ${activeFolderObj.color} border border-current inline-block`}
            />
            {$ui(activeFolderObj.label)}
          </span>
          <span className="text-[10px] px-2 py-0.2 rounded-full bg-primary/10 text-primary font-extrabold">
            {totalFiles}{$ui("files")}</span>
        </div>

        {canManageDocs && (
          <button
            onClick={() => onOpenNewFolder(activeFolderObj.parent_id || activeFolderObj.id)}
            className="text-xs font-bold text-primary hover:bg-primary/10 px-2.5 py-1 rounded-lg transition-colors flex items-center gap-1 cursor-pointer self-start sm:self-auto"
          >
            <i className="ri-folder-add-line text-sm" />{$ui("+ New Subfolder")}</button>
        )}
      </div>

      {/* Subfolder chips / mini-cards */}
      {currentSubfolders.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-border">
          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mr-1">{$ui("Subfolders:")}</span>
          {currentSubfolders.map((sub) => {
            const isSubActive = activeCategory === sub.id;
            const count = categoryCounts[sub.id] || 0;
            return (
              <button
                key={sub.id}
                onClick={() => onSelectCategory(sub.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                  isSubActive
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-muted hover:bg-accent text-foreground border-border"
                }`}
              >
                <i className={sub.icon || "ri-folder-2-line"} />
                <span>{$ui(sub.label)}</span>
                <span
                  className={`text-[9px] px-1.5 py-0.2 rounded-full font-bold ${
                    isSubActive ? "bg-white/20 text-white" : "bg-muted text-foreground"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
});

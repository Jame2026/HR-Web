import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Document } from "../types";
import { FILE_TYPE_COLOR, FILE_TYPE_ICON } from "../constants";

interface DocumentDrawerRelatedProps {
  relatedDocuments: Document[];
  onSelectDoc: (doc: Document) => void;
}

export const DocumentDrawerRelated = memo(function DocumentDrawerRelated({
  relatedDocuments,
  onSelectDoc,
}: DocumentDrawerRelatedProps) {
  const $ui = useAppUiText();
  if (relatedDocuments.length === 0) {
    return (
      <div className="text-center py-10 text-xs text-muted-foreground">{$ui("No other files in this folder.")}</div>
    );
  }

  return (
    <div className="space-y-2">
      <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-2">{$ui("Other Files In This Folder:")}</span>
      {relatedDocuments.map((rd) => {
        const typeColor = FILE_TYPE_COLOR[rd.file_type] || "bg-muted text-foreground border-border";
        const typeIcon = FILE_TYPE_ICON[rd.file_type] || "ri-file-line";

        return (
          <div
            key={rd.id}
            onClick={() => onSelectDoc(rd)}
            className="flex items-center gap-3 p-3 rounded-2xl border border-border hover:border-primary/30 hover:bg-accent transition-all cursor-pointer group"
          >
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-sm font-bold border shrink-0 ${typeColor}`}>
              <i className={typeIcon} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-foreground group-hover:text-primary truncate">
                {rd.title}
              </p>
              <p className="text-[10px] text-muted-foreground">
                v{rd.version}{" "}{$ui("&bull;")}{" "}{rd.file_size || (rd.file_size_kb ? $ui("{{value0}} KB", { value0: (rd.file_size_kb) }) : "—")}
              </p>
            </div>
            <i className="ri-arrow-right-s-line text-muted-foreground group-hover:text-primary" />
          </div>
        );
      })}
    </div>
  );
});

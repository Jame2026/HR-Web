import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { OvertimeTypeEntry } from "./OvertimeTypeForm";

interface OvertimeTypeRowProps {
  item: OvertimeTypeEntry;
  index: number;
  canManage: boolean;
  isEditing: boolean;
  onEdit: (index: number) => void;
  onDelete: (index: number) => void;
}

export function OvertimeTypeRow({
  item: t,
  index: i,
  canManage,
  isEditing,
  onEdit,
  onDelete,
}: Readonly<OvertimeTypeRowProps>) {
  const $ui = useAppUiText();
  return (
    <div className="flex items-center gap-3 px-4 py-3 bg-muted rounded-xl border border-border group">
      <div className="w-7 h-7 rounded-lg bg-primary/10 dark:bg-sky-950/50 flex items-center justify-center shrink-0">
        <i className="ri-timer-line text-xs text-primary dark:text-sky-400" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-bold text-foreground truncate">{t.name}</p>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-[10px] font-mono text-muted-foreground">{t.code}</span>
          <span className="w-1 h-1 rounded-full bg-gray-300 dark:bg-slate-600" />
          <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">{t.rate}x</span>
          {t.remark && (
            <>
              <span className="w-1 h-1 rounded-full bg-gray-300 dark:bg-slate-600" />
              <span className="text-[10px] text-muted-foreground italic truncate max-w-[120px]">{t.remark}</span>
            </>
          )}
        </div>
      </div>
      {canManage && !isEditing && (
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={() => onEdit(i)}
            className="p-1.5 hover:bg-primary/10 text-muted-foreground hover:text-primary dark:hover:text-sky-400 rounded-lg cursor-pointer transition-colors"
            title={$ui("Edit")}
          >
            <i className="ri-pencil-line text-xs" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(i)}
            className="p-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-muted-foreground hover:text-rose-500 rounded-lg cursor-pointer transition-colors"
            title={$ui("Delete")}
          >
            <i className="ri-delete-bin-line text-xs" />
          </button>
        </div>
      )}
    </div>
  );
}

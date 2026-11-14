import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface RecordStatusFilterProps {
  recordStatus: "all" | "active" | "deleted";
  setRecordStatus: (st: "all" | "active" | "deleted") => void;
}

export const RecordStatusFilter = memo(function RecordStatusFilter({
  recordStatus,
  setRecordStatus,
}: RecordStatusFilterProps) {
  const $ui = useAppUiText();
  return (
    <div className="p-4">
      <div className="flex items-center justify-between mb-2">
        <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">{$ui("Record Status")}</label>
        {recordStatus !== "all" && (
          <button
            onClick={() => setRecordStatus("all")}
            className="text-[11px] text-primary font-medium hover:underline cursor-pointer"
          >{$ui("Reset")}</button>
        )}
      </div>
      <div className="grid grid-cols-3 gap-1 p-1 bg-muted rounded-lg border border-border">
        <button
          type="button"
          onClick={() => setRecordStatus("all")}
          className={`py-1.5 px-2 text-xs font-semibold rounded-md transition-all cursor-pointer text-center ${
            recordStatus === "all"
              ? "bg-primary text-primary-foreground shadow-2xs"
              : "text-foreground hover:text-foreground hover:bg-white/80"
          }`}
        >{$ui("All")}</button>
        <button
          type="button"
          onClick={() => setRecordStatus("active")}
          className={`py-1.5 px-2 text-xs font-semibold rounded-md transition-all cursor-pointer text-center ${
            recordStatus === "active"
              ? "bg-emerald-600 text-white shadow-2xs"
              : "text-foreground hover:text-emerald-700 hover:bg-white/80"
          }`}
        >{$ui("Active")}</button>
        <button
          type="button"
          onClick={() => setRecordStatus("deleted")}
          className={`py-1.5 px-2 text-xs font-semibold rounded-md transition-all cursor-pointer text-center ${
            recordStatus === "deleted"
              ? "bg-rose-600 text-white shadow-2xs"
              : "text-foreground hover:text-rose-700 hover:bg-white/80"
          }`}
        >{$ui("Deleted")}</button>
      </div>
    </div>
  );
});

import { useUiText as useAppUiText } from "@/hooks/useUiText";
type RecordStatus = "all" | "active" | "deleted";

interface StatusOption {
  value: RecordStatus;
  label: string;
  activeClass: string;
}

const OPTIONS: StatusOption[] = [
  { value: "all", label: "All", activeClass: "bg-primary text-primary-foreground shadow-xs" },
  { value: "active", label: "Active", activeClass: "bg-emerald-600 text-white shadow-xs" },
  { value: "deleted", label: "Deleted", activeClass: "bg-rose-600 text-white shadow-xs" },
];

interface RecordStatusFilterProps {
  recordStatus: RecordStatus;
  setRecordStatus: (v: RecordStatus) => void;
}

export function RecordStatusFilter({ recordStatus, setRecordStatus }: RecordStatusFilterProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white border border-border rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{$ui("Record Status")}</p>
        {recordStatus !== "all" && (
          <button
            onClick={() => setRecordStatus("all")}
            className="text-[11px] text-primary hover:underline cursor-pointer"
          >{$ui("Reset")}</button>
        )}
      </div>
      <div className="grid grid-cols-3 gap-1.5 p-1 bg-muted rounded-xl border border-border">
        {OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => setRecordStatus(opt.value)}
            className={`py-1.5 px-2 text-xs font-semibold rounded-lg transition-all cursor-pointer text-center ${
              recordStatus === opt.value
                ? opt.activeClass
                : "text-foreground hover:text-foreground hover:bg-white/80"
            }`}
          >
            {$ui(opt.label)}
          </button>
        ))}
      </div>
    </div>
  );
}

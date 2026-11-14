import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { deptColors } from "../constants";

export function DepartmentLegend() {
  const $ui = useAppUiText();
  return (
    <div className="mt-5 flex flex-wrap items-center gap-3">
      <span className="text-[11px] font-semibold text-muted-foreground uppercase">{$ui("Departments:")}</span>
      {Object.entries(deptColors).slice(0, 7).map(([dept, color]) => (
        <div key={dept} className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: color }} />
          <span className="text-[11px] text-foreground">{dept}</span>
        </div>
      ))}
    </div>
  );
}

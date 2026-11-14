import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { MODULE_COLORS } from "../constants";

interface ModuleStatsRowProps {
  topModules: [string, number][];
  moduleFilter: string;
  onSelectModule: (module: string) => void;
}

export const ModuleStatsRow = memo(function ModuleStatsRow({
  topModules,
  moduleFilter,
  onSelectModule,
}: ModuleStatsRowProps) {
  const $ui = useAppUiText();
  if (topModules.length === 0) return null;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-6">
      {topModules.map(([mod, count]) => (
        <button
          key={mod}
          onClick={() => onSelectModule(mod)}
          className={`bg-white border rounded-xl p-3 text-left transition-all cursor-pointer ${
            moduleFilter === mod
              ? "border-primary ring-1 ring-primary/20"
              : "border-border hover:border-border"
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span
              className={`text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                MODULE_COLORS[mod] || "bg-muted text-foreground"
              }`}
            >
              {mod}
            </span>
            <span className="text-xl font-bold text-foreground">{count}</span>
          </div>
          <p className="text-[11px] text-muted-foreground">{$ui("events")}</p>
        </button>
      ))}
    </div>
  );
});

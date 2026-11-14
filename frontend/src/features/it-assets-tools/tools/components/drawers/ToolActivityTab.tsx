import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useMemo } from "react";
import type { ToolUsage } from "../../types";
import { ACTION_LABELS } from "../../constants";
import { formatDateTime, initials } from "../../toolsUtils";

interface ToolActivityTabProps {
  toolId: number;
  usages: ToolUsage[];
}

export const ToolActivityTab = memo(function ToolActivityTab({
  toolId,
  usages,
}: ToolActivityTabProps) {
  const $ui = useAppUiText();
  const toolUsages = useMemo(() => {
    return usages.filter((u) => u.tool_id === toolId);
  }, [usages, toolId]);

  if (toolUsages.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground text-xs">{$ui("No usage records logged for this tool yet.")}</div>
    );
  }

  return (
    <div className="divide-y divide-border">
      {toolUsages.map((u) => {
        const act = ACTION_LABELS[u.action] || {
          label: u.action,
          icon: "ri-flashlight-line",
          color: "text-foreground bg-muted",
        };
        const empName = u.employees
          ? `${u.employees.last_name} ${u.employees.first_name}`
          : "User";

        return (
          <div key={u.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              {u.employees?.avatar_url ? (
                <img
                  src={u.employees.avatar_url}
                  alt={empName}
                  className="w-6 h-6 rounded-full object-cover shrink-0"
                />
              ) : (
                <div className="w-6 h-6 rounded-full bg-primary text-primary-foreground text-[8px] font-bold flex items-center justify-center shrink-0">
                  {initials(u.employees?.first_name, u.employees?.last_name)}
                </div>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-foreground truncate">{empName}</span>
                  <span
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-semibold ${act.color}`}
                  >
                    {$ui(act.label)}
                  </span>
                </div>
                <p className="text-[10px] text-muted-foreground">{formatDateTime(u.created_at)}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
});

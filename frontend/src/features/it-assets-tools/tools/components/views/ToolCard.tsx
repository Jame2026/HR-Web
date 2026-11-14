import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Link } from "react-router-dom";
import type { Tool, ToolAssignment, ToolUsage } from "../../types";
import { TOOL_ROUTES, CATEGORY_STYLES } from "../../constants";

interface ToolCardProps {
  tool: Tool;
  assignments: ToolAssignment[];
  usages: ToolUsage[];
  canManage: boolean;
  onSelect: (t: Tool) => void;
  onOpenAssign: (t: Tool) => void;
  onToggleStatus: (t: Tool) => void;
}

export const ToolCard = memo(function ToolCard({
  tool,
  assignments,
  usages,
  canManage,
  onSelect,
  onOpenAssign,
  onToggleStatus,
}: ToolCardProps) {
  const $ui = useAppUiText();
  const catStyle =
    CATEGORY_STYLES[tool.category] || CATEGORY_STYLES.Productivity;
  const assignedCount = assignments.filter((a) => a.tool_id === tool.id).length;
  const usageCount = usages.filter((u) => u.tool_id === tool.id).length;
  const route = TOOL_ROUTES[tool.name] || "/";

  return (
    <div className="bg-white rounded-2xl p-5 border border-border shadow-2xs hover:shadow-md hover:border-border transition-all flex flex-col justify-between group">
      <div>
        {/* Top: Icon, Category & Status */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center text-xl shrink-0 group-hover:scale-105 transition-transform">
              <i className={tool.icon || "ri-tools-line"} />
            </div>
            <div>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold ${catStyle.bg} ${catStyle.color} border ${catStyle.border}`}
              >
                <i className={catStyle.icon} />
                {$ui(catStyle.label)}
              </span>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold capitalize ${
              tool.status === "active"
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200/60"
                : "bg-muted text-foreground border border-border"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                tool.status === "active" ? "bg-emerald-500" : "bg-gray-400"
              }`}
            />
            {tool.status}
          </span>
        </div>

        {/* Title & Description */}
        <h3 className="text-sm font-bold text-foreground leading-snug group-hover:text-primary transition-colors">
          {tool.name}
        </h3>
        <p className="text-xs text-muted-foreground line-clamp-2 mt-1 leading-relaxed">
          {tool.description}
        </p>
      </div>

      {/* Metrics & Actions */}
      <div className="pt-4 mt-4 border-t border-gray-50 space-y-3">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <button
            onClick={() => onSelect(tool)}
            className="hover:text-primary font-medium flex items-center gap-1 cursor-pointer transition-colors"
          >
            <i className="ri-team-line" />
            <span>{assignedCount}{" "}{$ui("staff")}</span>
          </button>
          <span className="text-[11px] text-muted-foreground">{usageCount}{" "}{$ui("events")}</span>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to={route}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-primary text-primary-foreground rounded-xl text-xs font-semibold hover:bg-[#1F336A] transition-colors shadow-2xs"
          >
            <span>{$ui("Launch Tool")}</span>
            <i className="ri-arrow-right-line text-xs" />
          </Link>

          {canManage && (
            <button
              onClick={() => onOpenAssign(tool)}
              title={$ui("Grant access to staff")}
              className="p-2 rounded-xl border border-border bg-muted hover:bg-accent text-foreground cursor-pointer transition-colors"
            >
              <i className="ri-user-add-line" />
            </button>
          )}

          <button
            onClick={() => onSelect(tool)}
            title={$ui("Inspect permissions & history")}
            className="p-2 rounded-xl border border-border bg-muted hover:bg-accent text-foreground cursor-pointer transition-colors"
          >
            <i className="ri-information-line" />
          </button>
        </div>
      </div>
    </div>
  );
});

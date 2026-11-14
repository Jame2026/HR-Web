import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Link } from "react-router-dom";
import type { TreeNode, Employee } from "../../types";
import { DEPT_COLORS } from "../../constants";
import { nodeMatchesFilters, subtreeMatchesFilters } from "../../orgChartUtils";

interface OrgNodeProps {
  node: TreeNode;
  onToggle: (id: string) => void;
  searchTerm: string;
  deptFilter: string;
  onSelectEmployee: (emp: Employee) => void;
}

export const OrgNode = memo(function OrgNode({
  node,
  onToggle,
  searchTerm,
  deptFilter,
  onSelectEmployee,
}: OrgNodeProps) {
  const $ui = useAppUiText();
  const directReportsCount = node.children.length;
  const hasChildren = directReportsCount > 0;
  const isMatch = nodeMatchesFilters(node, searchTerm, deptFilter);
  const deptColor = DEPT_COLORS[node.department] || "bg-primary";

  const isExecutive = /ceo|chairman|chairwoman|president|director|founder/i.test(node.role);
  const isManager = /manager|lead|head|supervisor/i.test(node.role);

  if ((searchTerm || deptFilter) && !subtreeMatchesFilters(node, searchTerm, deptFilter)) {
    return null;
  }

  return (
    <div className="flex flex-col items-center">
      {/* Connector line coming from above */}
      {node.depth > 0 && <div className="w-0.5 h-6 bg-gray-300 dark:bg-gray-700" />}

      {/* Node Card */}
      <div
        onClick={() => {
          onSelectEmployee(node);
        }}
        className={`group relative flex flex-col items-center p-4 rounded-2xl border transition-all duration-200 cursor-pointer min-w-[216px] max-w-[236px] shadow-xs hover:shadow-lg hover:-translate-y-0.5 ${
          isMatch && searchTerm
            ? "border-primary dark:border-blue-500 bg-blue-50/80 dark:bg-blue-950/60 ring-4 ring-primary/15 dark:ring-blue-500/20 scale-105"
            : isExecutive
            ? "border-primary/40 dark:border-blue-700/50 bg-gradient-to-b from-blue-50/30 to-white dark:from-blue-950/30 dark:to-slate-900 hover:border-primary dark:hover:border-blue-500"
            : isManager
            ? "border-amber-300/80 dark:border-amber-700/50 bg-gradient-to-b from-amber-50/20 to-white dark:from-amber-950/20 dark:to-slate-900 hover:border-amber-400 dark:hover:border-amber-500"
            : "border-border bg-white hover:border-input dark:hover:border-slate-700"
        }`}
      >
        {/* Top Department Accent Bar */}
        <div className={`absolute top-0 left-0 right-0 h-1.5 ${deptColor} rounded-t-2xl shadow-2xs`} />

        {/* Level Tag (Executive / Manager) */}
        {isExecutive ? (
          <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-wider bg-blue-100/90 dark:bg-blue-950/80 text-primary dark:text-sky-300 border border-blue-200/60 dark:border-blue-800/60 shadow-2xs">{$ui("Executive")}</span>
        ) : isManager ? (
          <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-lg text-[9px] font-extrabold uppercase tracking-wider bg-amber-100/90 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/60 shadow-2xs">{$ui("Lead")}</span>
        ) : null}

        {/* Avatar & Info */}
        <Link
          to={`/employees/${node.id}`}
          className="flex flex-col items-center w-full mt-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          {node.avatar_url ? (
            <img
              src={node.avatar_url}
              alt=""
              className="w-14 h-14 rounded-2xl object-cover border-2 border-white dark:border-slate-800 shadow-sm mb-2 group-hover:scale-105 transition-transform aspect-square"
            />
          ) : (
            <div
              className={`w-14 h-14 rounded-2xl ${deptColor} flex items-center justify-center text-white font-black text-sm shadow-sm mb-2 group-hover:scale-105 transition-transform aspect-square`}
            >
              {node.first_name?.[0]}
              {node.last_name?.[0]}
            </div>
          )}

          <p className="text-xs font-bold text-foreground text-center leading-tight hover:text-primary dark:hover:text-sky-400 transition-colors truncate w-full">
            {node.last_name} {node.first_name}
          </p>
        </Link>

        {/* Role */}
        <p className="text-[11px] text-muted-foreground font-medium text-center mt-0.5 line-clamp-1">
          {node.role}
        </p>

        {/* Department Badge */}
        <div className="flex items-center gap-1.5 mt-2 flex-wrap justify-center">
          <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full text-white ${deptColor} shadow-2xs`}>
            {node.department}
          </span>
        </div>

        {/* Branch / Status Row */}
        <div className="flex items-center justify-between w-full mt-2.5 pt-2 border-t border-border text-[10px] text-muted-foreground">
          <span className="truncate max-w-[110px] font-medium text-muted-foreground flex items-center gap-1">
            <i className="ri-building-line text-xs text-muted-foreground" />
            {node.branches?.name || $ui("Branch Staff")}
          </span>
          <div className="flex items-center gap-1">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                node.status === "active" ? "bg-emerald-500" : "bg-amber-500"
              }`}
            />
            <span className="capitalize font-semibold text-foreground">{node.status}</span>
          </div>
        </div>

        {/* Expand / Collapse Subordinates Button */}
        {hasChildren && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggle(node.id);
            }}
            className={`absolute -bottom-3.5 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full text-[10px] font-extrabold border flex items-center gap-1.5 transition-all cursor-pointer shadow-xs active:scale-95 ${
              node.expanded
                ? "bg-white text-foreground border-border hover:bg-accent"
                : "bg-primary dark:bg-blue-600 text-primary-foreground border-primary dark:border-blue-600 hover:bg-[#1E3066] dark:hover:bg-blue-700"
            }`}
            title={node.expanded ? $ui("Collapse team") : $ui("Expand {{value0}} direct reports", { value0: (directReportsCount) })}
          >
            <i
              className={`ri-arrow-down-s-line text-xs transition-transform ${
                node.expanded ? "rotate-180" : ""
              }`}
            />
            <span>{node.expanded ? $ui("{{value0}} reports", { value0: (directReportsCount) }) : $ui("+{{value0}} reports", { value0: (directReportsCount) })}</span>
          </button>
        )}
      </div>

      {/* Children Subtree with branch lines */}
      {node.expanded && hasChildren && (
        <div className="mt-7 flex flex-col items-center">
          {/* Vertical stem from parent */}
          <div className="w-0.5 h-5 bg-gray-300 dark:bg-gray-700" />

          {directReportsCount > 1 ? (
            <div className="relative flex gap-8 pt-0">
              {/* Horizontal Connecting Crossbar */}
              <div
                className="absolute top-0 left-4 right-4 h-0.5 bg-gray-300 dark:bg-gray-700"
                style={{
                  left: "calc(110px)",
                  right: "calc(110px)",
                }}
              />
              {node.children.map((child) => (
                <OrgNode
                  key={child.id}
                  node={child}
                  onToggle={onToggle}
                  searchTerm={searchTerm}
                  deptFilter={deptFilter}
                  onSelectEmployee={onSelectEmployee}
                />
              ))}
            </div>
          ) : (
            <div className="pt-0">
              <OrgNode
                node={node.children[0]}
                onToggle={onToggle}
                searchTerm={searchTerm}
                deptFilter={deptFilter}
                onSelectEmployee={onSelectEmployee}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
});

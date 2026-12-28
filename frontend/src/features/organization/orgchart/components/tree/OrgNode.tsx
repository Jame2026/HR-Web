import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Link } from "react-router-dom";
import type { TreeNode, Employee } from "../../types";
import { nodeMatchesFilters, subtreeMatchesFilters } from "../../orgChartUtils";

interface OrgNodeProps {
  node: TreeNode;
  onToggle: (id: string) => void;
  searchTerm: string;
  deptFilter: string;
  onSelectEmployee: (emp: Employee) => void;
}

const LINE = "absolute bg-slate-300 dark:bg-slate-700";

export const OrgNode = memo(function OrgNode({
  node,
  onToggle,
  searchTerm,
  deptFilter,
  onSelectEmployee,
}: OrgNodeProps) {
  const $ui = useAppUiText();
  const filtering = Boolean(searchTerm || deptFilter);

  if (filtering && !subtreeMatchesFilters(node, searchTerm, deptFilter)) return null;

  const reportCount = node.children.length;
  // Filtered-out reports are dropped here so no connector is drawn to an empty slot.
  const visibleChildren = filtering
    ? node.children.filter((child) => subtreeMatchesFilters(child, searchTerm, deptFilter))
    : node.children;
  const isRoot = node.depth === 0;
  const isSearchMatch = Boolean(searchTerm) && nodeMatchesFilters(node, searchTerm, deptFilter);
  const initials = `${node.first_name?.[0] ?? ""}${node.last_name?.[0] ?? ""}`.toUpperCase();
  const avatarClass = `rounded-full ${isRoot ? "size-12" : "size-9"}`;
  const toggleLabel = node.expanded
    ? $ui("Collapse ({{value0}})", { value0: reportCount })
    : $ui("Expand ({{value0}})", { value0: reportCount });

  return (
    <div className="flex flex-col items-center">
      <div
        onClick={() => onSelectEmployee(node)}
        className={`flex min-h-32 w-44 cursor-pointer flex-col items-center rounded-lg border px-3 py-4 text-center shadow-sm transition-shadow hover:shadow-md ${
          isRoot
            ? "border-blue-200 bg-blue-50/60 dark:border-blue-900 dark:bg-blue-950/30"
            : "border-border bg-card"
        } ${isSearchMatch ? "ring-2 ring-primary" : ""}`}
      >
        <Link
          to={`/employees/${node.id}`}
          className="group flex w-full flex-col items-center"
          onClick={(event) => event.stopPropagation()}
        >
          {node.avatar_url ? (
            <img src={node.avatar_url} alt="" className={`${avatarClass} object-cover`} />
          ) : (
            <span
              aria-hidden="true"
              className={`${avatarClass} flex items-center justify-center font-semibold ${
                isRoot
                  ? "bg-blue-700 text-sm text-white"
                  : "bg-blue-100 text-xs text-blue-900 dark:bg-blue-950 dark:text-blue-200"
              }`}
            >
              {initials}
            </span>
          )}
          <span className="mt-2.5 w-full text-[13px] font-semibold leading-tight text-foreground group-hover:text-primary">
            {node.last_name} {node.first_name}
          </span>
        </Link>

        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{node.role}</p>

        {reportCount > 0 && (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onToggle(node.id);
            }}
            aria-expanded={node.expanded}
            className="mt-2.5 cursor-pointer rounded-md border border-primary/40 px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/10"
          >
            {toggleLabel}
          </button>
        )}
      </div>

      {node.expanded && visibleChildren.length > 0 && (
        <>
          <div className="h-5 w-px bg-slate-300 dark:bg-slate-700" />
          <div className="flex items-start">
            {visibleChildren.map((child, index) => (
              <div key={child.id} className="relative flex flex-col items-center px-2 pt-5">
                {/* The halves join with the neighbours' to form the crossbar. */}
                {index > 0 && <span className={`${LINE} left-0 top-0 h-px w-1/2`} />}
                {index < visibleChildren.length - 1 && <span className={`${LINE} right-0 top-0 h-px w-1/2`} />}
                <span className={`${LINE} left-1/2 top-0 h-5 w-px`} />
                <OrgNode
                  node={child}
                  onToggle={onToggle}
                  searchTerm={searchTerm}
                  deptFilter={deptFilter}
                  onSelectEmployee={onSelectEmployee}
                />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
});

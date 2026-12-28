import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useCallback, useMemo } from "react";
import type { Employee, TreeNode } from "../types";
import { buildTree, subtreeMatchesFilters } from "../orgChartUtils";
import { toast } from "@/components/Toast";

const DEFAULT_DEPTH = 3;

/** IDs to expand so that `levels` rows are visible; 0 expands everything. */
function expandedForDepth(employees: Employee[], levels: number): Set<string> {
  const ids = new Set<string>();
  const visit = (nodes: TreeNode[]) => {
    for (const node of nodes) {
      if (levels > 0 && node.depth >= levels - 1) continue;
      if (node.children.length > 0) ids.add(node.id);
      visit(node.children);
    }
  };
  visit(buildTree(employees));
  return ids;
}

export function useOrgChartTree(
  employees: Employee[],
  deptFilter: string,
  searchTerm: string
) {
  const [tree, setTree] = useState<TreeNode[]>([]);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [depth, setDepth] = useState(DEFAULT_DEPTH);

  // Check whether any employee in the current branch has subordinates
  const hasExpandableNodes = useMemo(() => {
    const ids = new Set(employees.map((e) => e.id));
    return employees.some((e) => e.reports_to && ids.has(e.reports_to));
  }, [employees]);

  // On load, branch change or a new depth choice, show that many levels.
  useEffect(() => {
    setExpandedIds(expandedForDepth(employees, depth));
  }, [employees, depth]);

  useEffect(() => {
    const t = buildTree(employees);
    const applyExpanded = (nodes: TreeNode[]): TreeNode[] =>
      nodes.map((n) => {
        const forceExpand =
          (Boolean(searchTerm) || Boolean(deptFilter)) &&
          n.children.some((c) => subtreeMatchesFilters(c, searchTerm, deptFilter));
        return {
          ...n,
          expanded: expandedIds.has(n.id) || forceExpand,
          children: applyExpanded(n.children),
        };
      });
    setTree(applyExpanded(t));
  }, [employees, expandedIds, deptFilter, searchTerm]);

  const toggleNode = useCallback((id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const expandAll = useCallback(() => {
    // Expand every node that has subordinates
    const parentIds = new Set<string>();
    employees.forEach((e) => {
      if (employees.some((sub) => sub.reports_to === e.id)) {
        parentIds.add(e.id);
      }
    });

    if (parentIds.size === 0) {
      toast(
        appUiText("Hierarchy Info"),
        appUiText("All employee cards are already shown at top level. Assign managers in Directory List to build reporting teams."),
        "info"
      );
      return;
    }

    setExpandedIds(parentIds);
    toast(appUiText("Organization Chart"), appUiText("Expanded all {{value0}} team{{value1}}.", { value0: (parentIds.size), value1: (parentIds.size > 1 ? "s" : "") }), "success");
  }, [employees]);

  const collapseAll = useCallback(() => {
    if (!hasExpandableNodes) {
      toast(
        appUiText("Hierarchy Info"),
        appUiText("No subordinate reporting branches to collapse. All employees are already at top level."),
        "info"
      );
      return;
    }

    setExpandedIds(new Set());
    toast(appUiText("Organization Chart"), appUiText("Collapsed all subordinate branches."), "success");
  }, [hasExpandableNodes]);

  return {
    tree,
    expandedIds,
    setExpandedIds,
    toggleNode,
    expandAll,
    collapseAll,
    hasExpandableNodes,
    depth,
    setDepth,
  };
}

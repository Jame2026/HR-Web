import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useEffect } from "react";
import { api } from "@/shared/lib/apiClient";
import { Link } from "react-router-dom";
import type { Branch } from "../types";

export function BranchesSection() {
  const $ui = useAppUiText();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loadingBranches, setLoadingBranches] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get<Branch[]>("/reference/branches"),
      api.get<{ id: string; branch_id: string | null }[]>("/employees/directory"),
    ]).then(([branchesRes, empRes]) => {
      const branchesData = branchesRes || [];
      const empData = empRes || [];
      const countMap: Record<string, number> = {};
      for (const emp of empData) {
        if (emp.branch_id) {
          countMap[emp.branch_id] = (countMap[emp.branch_id] || 0) + 1;
        }
      }
      setBranches(
        branchesData.map((b) => ({
          ...b,
          employee_count: countMap[b.id] ?? 0,
        }))
      );
      setLoadingBranches(false);
    }).catch(() => setLoadingBranches(false));
  }, []);

  if (loadingBranches) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground">
        <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        <span className="text-[13px]">{$ui("Loading Organization...")}</span>
      </div>
    );
  }

  const activeBranches = branches.filter((b) => b.status === "active");
  const totalEmployees = branches.reduce(
    (sum, b) => sum + (b.employee_count || 0),
    0
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-4">
          <span className="text-[13px] text-muted-foreground">
            <strong className="text-foreground">{activeBranches.length}</strong>{" "}{$ui("active &middot;")}{$ui(totalEmployees.toLocaleString())}{$ui("total employees")}</span>
        </div>
        <Link
          to="/branches"
          className="px-4 py-2 bg-primary dark:bg-blue-600 text-primary-foreground text-[12px] font-semibold rounded-lg hover:bg-[#1F336A] dark:hover:bg-blue-700 transition-colors whitespace-nowrap cursor-pointer"
        >{$ui("Manage in Organization Module")}</Link>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {branches.map((b) => (
          <div
            key={b.id}
            className="border border-border rounded-xl p-5 flex items-start justify-between hover:border-primary/20 dark:hover:border-blue-500/30 dark:bg-slate-900/60 transition-colors"
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-primary/10 dark:bg-primary/30 flex items-center justify-center shrink-0 mt-0.5">
                <i className="ri-building-line text-primary dark:text-sky-300 text-sm w-5 h-5 flex items-center justify-center" />
              </div>
              <div>
                <p className="text-[14px] font-semibold text-foreground">
                  {b.name}
                </p>
                <p className="text-[12px] text-muted-foreground">{b.location}</p>
                <div className="flex items-center gap-2 mt-1.5">
                  <span className="text-[11px] text-muted-foreground">
                    {b.employee_count || 0}{$ui("employees")}</span>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      b.status === "active"
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border dark:border-emerald-800/60"
                        : "bg-muted text-muted-foreground dark:bg-slate-700 dark:text-slate-300"
                    }`}
                  >
                    {b.status}
                  </span>
                </div>
              </div>
            </div>
            <Link
              to="/branches"
              className="px-3 py-1.5 border border-border text-foreground text-[11px] font-medium rounded-lg hover:bg-accent transition-colors whitespace-nowrap shrink-0"
            >{$ui("View")}</Link>
          </div>
        ))}
      </div>
    </div>
  );
}

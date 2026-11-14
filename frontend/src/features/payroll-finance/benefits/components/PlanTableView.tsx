import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { BenefitPlan, Enrollment } from "../types";
import { PLAN_TYPE_CONFIG } from "../constants";

interface PlanTableViewProps {
  plans: BenefitPlan[];
  enrollments: Enrollment[];
  canManage: boolean;
  onSelectPlan: (plan: BenefitPlan) => void;
  onOpenEditPlan: (plan: BenefitPlan) => void;
  onDeletePlan: (plan: BenefitPlan) => void;
  onOpenEnrollModal: (planId: string) => void;
}

export const PlanTableView = memo(function PlanTableView({
  plans,
  enrollments,
  canManage,
  onSelectPlan,
  onOpenEditPlan,
  onDeletePlan,
  onOpenEnrollModal,
}: PlanTableViewProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white rounded-3xl border border-border shadow-2xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-border bg-muted text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
              <th className="px-5 py-3.5">{$ui("Benefit Plan")}</th>
              <th className="px-5 py-3.5">{$ui("Provider")}</th>
              <th className="px-5 py-3.5">{$ui("Category")}</th>
              <th className="px-5 py-3.5">{$ui("Coverage Value")}</th>
              <th className="px-5 py-3.5">{$ui("Employee / Mo")}</th>
              <th className="px-5 py-3.5">{$ui("Participation Rate")}</th>
              <th className="px-5 py-3.5">{$ui("Status")}</th>
              <th className="px-5 py-3.5 text-right">{$ui("Actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {plans.map((p) => {
              const typeCfg = PLAN_TYPE_CONFIG[p.type] || PLAN_TYPE_CONFIG.other;
              const enrolledCount = enrollments.filter((e) => e.plan_id === p.id && e.status === "enrolled").length;
              const rate = p.eligible_count > 0 ? ((enrolledCount / p.eligible_count) * 100).toFixed(1) : "0.0";

              return (
                <tr
                  key={p.id}
                  onClick={() => onSelectPlan(p)}
                  className="hover:bg-accent transition-colors cursor-pointer group"
                >
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-sm font-bold shrink-0 ${typeCfg.bg} ${typeCfg.color}`}>
                        <i className={typeCfg.icon} />
                      </div>
                      <div>
                        <p className="font-extrabold text-foreground group-hover:text-primary transition-colors">{p.name}</p>
                        <p className="text-[11px] text-muted-foreground truncate max-w-xs">{p.description || $ui("Company sponsored coverage plan")}</p>
                      </div>
                    </div>
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <span className="font-bold text-foreground">{p.provider}</span>
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${typeCfg.bg} ${typeCfg.color}`}>
                      <i className={typeCfg.icon} />
                      {$ui(typeCfg.label)}
                    </span>
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap font-extrabold text-foreground">
                    ${Number(p.coverage_amount).toLocaleString()}
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap font-bold text-foreground">
                    ${p.employee_contribution} /mo
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-1.5 bg-muted rounded-full overflow-hidden">
                        <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.min(100, Number(rate))}%` }} />
                      </div>
                      <span className="font-bold text-foreground text-[11px]">
                        {rate}% ({enrolledCount}/{p.eligible_count})
                      </span>
                    </div>
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider ${p.status === "active" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-muted text-muted-foreground border border-border"}`}>
                      {p.status}
                    </span>
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-end gap-1">
                      {canManage && (
                        <>
                          <button
                            type="button"
                            onClick={() => onOpenEnrollModal(p.id)}
                            className="px-2 py-1 bg-primary/10 hover:bg-primary text-primary hover:text-white rounded-lg text-[11px] font-bold transition-all cursor-pointer mr-1"
                          >{$ui("+ Enroll")}</button>
                          <button
                            type="button"
                            onClick={() => onOpenEditPlan(p)}
                            className="w-7 h-7 rounded-lg hover:bg-accent flex items-center justify-center text-muted-foreground hover:text-primary transition-colors cursor-pointer"
                            title={$ui("Edit Plan")}
                          >
                            <i className="ri-edit-line text-sm" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeletePlan(p)}
                            className="w-7 h-7 rounded-lg hover:bg-rose-50 flex items-center justify-center text-muted-foreground hover:text-rose-600 transition-colors cursor-pointer"
                            title={$ui("Delete Plan")}
                          >
                            <i className="ri-delete-bin-line text-sm" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => onSelectPlan(p)}
                        className="w-7 h-7 rounded-lg hover:bg-accent flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                        title={$ui("View Details")}
                      >
                        <i className="ri-arrow-right-s-line text-base" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
});

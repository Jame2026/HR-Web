import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { statusColors } from "../../constants";
import { BranchWorkSitesSection } from "../BranchWorkSitesSection";
import { BranchBiometricsSection } from "../BranchBiometricsSection";
import type { BranchOperationsTabProps } from "./types";

export const BranchOperationsTab = memo(function BranchOperationsTab({
  branch,
  canManageThisBranch,
  onOpenEditModal,
  onToggleStatus,
}: BranchOperationsTabProps) {
  const $ui = useAppUiText();
  return (
    <>
      {/* Branch Information */}
      <div className="p-5 border-b border-border">
        <h3 className="text-[12px] font-semibold text-muted-foreground uppercase tracking-wider mb-3">{$ui("Branch Info")}</h3>
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg bg-primary/10 text-primary">
              <i className="ri-user-star-line text-sm" />
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground">{$ui("Branch Manager")}</p>
              <p className="text-[13px] font-semibold text-foreground">{branch.manager_name}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <i className="ri-map-pin-2-line text-sm" />
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground">{$ui("Location")}</p>
              <p className="text-[13px] font-semibold text-foreground">{branch.location}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg bg-violet-50 text-violet-600">
              <i className="ri-checkbox-circle-line text-sm" />
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground">{$ui("Status")}</p>
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full capitalize ${statusColors[branch.status] || ""}`}>
                {branch.status}
              </span>
            </div>
          </div>
        </div>

        {canManageThisBranch && (
          <button
            type="button"
            onClick={() => onToggleStatus(branch)}
            className={`w-full mt-4 py-2 rounded-lg text-[12px] font-semibold transition-colors cursor-pointer ${
              branch.status === "active"
                ? "bg-rose-50 text-rose-600 hover:bg-rose-100"
                : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
            }`}
          >
            <i className={branch.status === "active" ? "ri-close-circle-line mr-1" : "ri-checkbox-circle-line mr-1"} />
            {branch.status === "active" ? $ui("Deactivate BU") : $ui("Reactivate BU")}
          </button>
        )}
      </div>

      {/* Schedule & Grace Policy Section */}
      <div className="p-5 border-b border-border bg-muted">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <i className="ri-time-line text-primary text-sm" />
            <h3 className="text-[12px] font-bold text-foreground uppercase tracking-wider">{$ui("Schedule & Grace Policy")}</h3>
          </div>
          {canManageThisBranch && (
            <button
              type="button"
              onClick={() => onOpenEditModal(branch)}
              className="text-[11px] font-bold text-primary hover:underline flex items-center gap-1 cursor-pointer bg-white px-2 py-1 rounded-md border border-border shadow-2xs"
              title={$ui("Adjust check-in/out and grace minutes")}
            >
              <i className="ri-edit-line text-xs" />{$ui("Adjust")}</button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="bg-white p-3 rounded-xl border border-border shadow-2xs">
            <div className="flex items-center gap-1.5 text-primary mb-1">
              <i className="ri-login-circle-line text-xs" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{$ui("Check-In")}</span>
            </div>
            <p className="text-sm font-bold text-foreground">
              {branch.work_start_time ? branch.work_start_time.slice(0, 5) : "08:00"}
            </p>
            <p className="text-[11px] text-emerald-600 font-semibold mt-1 flex items-center gap-1">
              <i className="ri-shield-check-line text-xs shrink-0" />
              <span>+{branch.late_grace_minutes ?? 15}{$ui("m late chance")}</span>
            </p>
          </div>

          <div className="bg-white p-3 rounded-xl border border-border shadow-2xs">
            <div className="flex items-center gap-1.5 text-primary mb-1">
              <i className="ri-logout-circle-line text-xs" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{$ui("Check-Out")}</span>
            </div>
            <p className="text-sm font-bold text-foreground">
              {branch.work_end_time ? branch.work_end_time.slice(0, 5) : "17:00"}
            </p>
            <p className="text-[11px] text-indigo-600 font-semibold mt-1 flex items-center gap-1">
              <i className="ri-timer-line text-xs shrink-0" />
              <span>{branch.early_leave_grace_minutes ?? 15}{$ui("m early grace")}</span>
            </p>
          </div>
        </div>

        <div className="mt-2.5 text-[11px] text-muted-foreground bg-white/80 p-2.5 rounded-lg border border-border flex items-start gap-1.5">
          <i className="ri-information-line text-primary text-xs mt-0.5 shrink-0" />
          <span>{$ui("Employees arriving within")}<strong className="text-foreground font-semibold">{branch.late_grace_minutes ?? 15}{" "}{$ui("mins")}</strong>{$ui("after check-in are granted a chance and marked On Time.")}</span>
        </div>
      </div>

      {/* Work Sites Subcomponent */}
      <BranchWorkSitesSection
        branchId={branch.id}
        branchName={branch.company_name || branch.name}
        canManage={canManageThisBranch}
      />

      {/* Biometric Fingerprint Machines Subcomponent */}
      {branch.is_biometrics_enabled && (
        <BranchBiometricsSection branchId={branch.id} branchName={branch.name} canManage={canManageThisBranch} />
      )}
    </>
  );
});

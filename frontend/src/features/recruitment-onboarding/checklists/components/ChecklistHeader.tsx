import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { OnboardingHire } from "../types";
import { getHireName } from "../checklistUtils";

interface ChecklistHeaderProps {
  selectedHire: OnboardingHire | null;
  populatingDefaults: boolean;
  onPopulateDefaultTasks: () => void;
  onOpenAddModal: () => void;
  onOpenExportModal: () => void;
  onOpenAuditLogs: () => void;
  onOpenSetupRequirements?: () => void;
}

export const ChecklistHeader = memo(function ChecklistHeader({
  selectedHire,
  populatingDefaults,
  onPopulateDefaultTasks,
  onOpenAddModal,
  onOpenExportModal,
  onOpenAuditLogs,
  onOpenSetupRequirements,
}: ChecklistHeaderProps) {
  const $ui = useAppUiText();
  const hireName = getHireName(selectedHire);

  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
      <div>
        <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">
          <span>{$ui("Lifecycle Management")}</span>
          <i className="ri-arrow-right-s-line text-xs" />
          <span className="text-primary font-bold">{$ui("Onboarding Checklist")}</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight flex items-center gap-2.5">
          <span>{$ui("New Hire Action Checklist")}</span>
          {selectedHire && (
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary hidden sm:inline-flex">
              {hireName}
            </span>
          )}
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground mt-1">{$ui("Track cross-departmental onboarding milestones, IT equipment assignment, and training orientation.")}</p>
      </div>

      <div className="flex items-center gap-2.5 flex-wrap">
        {onOpenSetupRequirements && (
          <button
            onClick={onOpenSetupRequirements}
            disabled={!selectedHire}
            className="px-3.5 py-2.5 bg-blue-50 border border-blue-200/80 hover:bg-blue-100 text-primary rounded-xl text-xs font-bold transition-all shadow-2xs cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
            title={$ui("Set up which requirements from Onboarding are needed for this employee")}
          >
            <i className="ri-settings-4-line text-sm" />
            <span>{$ui("Set up Requirements")}</span>
          </button>
        )}

        <button
          onClick={onPopulateDefaultTasks}
          disabled={populatingDefaults || !selectedHire}
          className="px-3.5 py-2.5 bg-white border border-border hover:bg-accent text-foreground rounded-xl text-xs font-bold transition-all shadow-2xs cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
          title={$ui("Reload standard 17-item checklist")}
        >
          <i className="ri-magic-line text-sm text-primary" />
          <span>{$ui("Load Standard Tasks")}</span>
        </button>

        <button
          onClick={onOpenExportModal}
          disabled={!selectedHire}
          className="p-2.5 bg-white border border-border hover:bg-accent text-foreground rounded-xl text-xs font-bold transition-all shadow-2xs cursor-pointer disabled:opacity-50"
          title={$ui("Export / Print Checklist")}
        >
          <i className="ri-printer-line text-sm" />
        </button>

        <button
          onClick={onOpenAuditLogs}
          disabled={!selectedHire}
          className="p-2.5 bg-white border border-border hover:bg-accent text-foreground rounded-xl text-xs font-bold transition-all shadow-2xs cursor-pointer disabled:opacity-50"
          title={$ui("Audit Trail History")}
        >
          <i className="ri-history-line text-sm" />
        </button>

        <button
          onClick={onOpenAddModal}
          disabled={!selectedHire}
          className="inline-flex items-center gap-2 bg-primary hover:bg-primary text-primary-foreground px-4 py-2.5 rounded-xl text-xs sm:text-[13px] font-bold transition-all shadow-sm hover:shadow-md cursor-pointer active:scale-98 disabled:opacity-50"
        >
          <i className="ri-add-circle-line text-base" />
          <span>{$ui("Add Custom Task")}</span>
        </button>
      </div>
    </div>
  );
});

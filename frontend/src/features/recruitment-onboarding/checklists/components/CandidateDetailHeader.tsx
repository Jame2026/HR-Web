import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { memo, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { OnboardingHire, ChecklistTask } from "../types";
import { getHireName, getHireInitials } from "../checklistUtils";
import { CandidateProgressionStages } from "./CandidateProgressionStages";
import { toast } from "@/components/Toast";

interface CandidateDetailHeaderProps {
  selectedHire: OnboardingHire | null;
  tasks: ChecklistTask[];
  onOpenAddModal: () => void;
  onOpenAuditLogs: () => void;
  onOpenSetupRequirements?: () => void;
}

export const CandidateDetailHeader = memo(function CandidateDetailHeader({
  selectedHire,
  tasks,
  onOpenAddModal,
  onOpenAuditLogs,
  onOpenSetupRequirements,
}: CandidateDetailHeaderProps) {
  const $ui = useAppUiText();
  const navigate = useNavigate();

  const hireTasks = useMemo(() => {
    if (!selectedHire) return [];
    return tasks.filter((t) => t.onboarding_request_id === selectedHire.id);
  }, [selectedHire, tasks]);

  const stats = useMemo(() => {
    const total = hireTasks.length;
    const completed = hireTasks.filter((t) => t.completed).length;
    return { total, completed, pending: total - completed, pct: total > 0 ? Math.round((completed / total) * 100) : 0 };
  }, [hireTasks]);

  const stageStats = useMemo(() => {
    const getCount = (cat: string) => {
      const catTasks = hireTasks.filter((t) => t.category === cat);
      return { done: catTasks.filter((t) => t.completed).length, total: catTasks.length };
    };
    return {
      documents: getCount("documents"),
      it_setup: getCount("it_setup"),
      training: getCount("training"),
      general: getCount("general"),
    };
  }, [hireTasks]);

  if (!selectedHire) return null;

  const hireName = getHireName(selectedHire);
  const initials = getHireInitials(selectedHire);
  const emp = selectedHire.employees;
  const isPending = selectedHire.status === "pending";

  const handleOpenHub = () => navigate(`/onboarding?highlight=${selectedHire.id}`);

  const copyReport = () => {
    const reportText = `Onboarding Checklist Report for ${hireName}\nProgress: ${stats.pct}%\nCompleted: ${stats.completed}/${stats.total}\nStage: ${selectedHire.stage}`;
    navigator.clipboard.writeText(reportText);
    toast.success(appUiText("Report copied to clipboard!"));
  };

  return (
    <div className="bg-white rounded-3xl border border-border p-5 sm:p-6 shadow-2xs space-y-4 mb-6">
      {/* Top Profile & Row Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center font-bold text-sm shrink-0 shadow-2xs">
            {initials}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-black text-foreground leading-tight">{hireName}</h2>
              {emp?.candidate_code && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold font-mono bg-blue-50 text-primary border border-blue-200/60 inline-flex items-center gap-1">
                  <i className="ri-fingerprint-line text-[12px]" />
                  {emp.candidate_code}
                </span>
              )}
              <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${isPending ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>
                {selectedHire.status}
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-muted text-foreground">{$ui("Stage:")}{selectedHire.stage}
              </span>
              {emp?.resume_url && (
                <a
                  href={emp.resume_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200/60 hover:bg-rose-100 inline-flex items-center gap-1"
                >
                  <i className="ri-file-pdf-fill" />{$ui("Candidate CV")}</a>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground font-semibold mt-1">{$ui("Day")}{selectedHire.day_count}{" "}{$ui("&middot;")}{" "}{emp?.role || $ui("Staff")}{" "}{$ui("&middot;")}{" "}{emp?.department || $ui("HR")}{" "}{$ui("&middot;")}{" "}{emp?.branches?.name || $ui("Headquarters")}
              {emp?.location && $ui("· {{value0}}", { value0: (emp.location) })}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button type="button" onClick={onOpenAuditLogs} className="px-3.5 py-2 bg-muted hover:bg-accent border border-border rounded-xl text-xs font-bold text-foreground transition-colors cursor-pointer">{$ui("View Details")}</button>
          <button type="button" onClick={handleOpenHub} className="px-3.5 py-2 bg-muted hover:bg-accent border border-border rounded-xl text-xs font-bold text-foreground transition-colors cursor-pointer">{$ui("Open in Onboarding Hub")}</button>
          <button type="button" onClick={copyReport} className="px-3.5 py-2 bg-muted hover:bg-accent border border-border rounded-xl text-xs font-bold text-foreground transition-colors cursor-pointer">{$ui("Copy Report")}</button>
          {onOpenSetupRequirements && (
            <button
              type="button"
              onClick={onOpenSetupRequirements}
              className="px-3 py-2 bg-blue-50 hover:bg-blue-100 border border-blue-200 text-primary rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
              title={$ui("Set up which requirements from Onboarding are needed for this employee")}
            >
              <i className="ri-settings-4-line text-sm" />
              <span>{$ui("Set up Requirements")}</span>
            </button>
          )}
          <button type="button" onClick={onOpenAddModal} className="px-4 py-2 bg-primary hover:bg-primary text-primary-foreground rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer">{$ui("+ Add Task")}</button>
        </div>
      </div>

      {/* Completion Progress Bar */}
      <div className="space-y-1.5">
        <div className="flex justify-between items-center text-xs font-bold text-foreground">
          <span>{$ui("Checklist Completion (")}{stats.completed}{" "}{$ui("of")}{" "}{stats.total}{" "}{$ui("done)")}</span>
          <span>{stats.pct}%</span>
        </div>
        <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
          <div className="h-full bg-emerald-500 rounded-full transition-all duration-300" style={{ width: `${stats.pct}%` }} />
        </div>
        <div className="flex items-center gap-3 text-[10px] font-black text-muted-foreground uppercase tracking-wider">
          <span>{$ui("Total:")}{" "}{stats.total}</span>
          <span>{$ui("&bull;")}</span>
          <span className="text-emerald-600">{$ui("Completed:")}{" "}{stats.completed}</span>
          <span>{$ui("&bull;")}</span>
          <span className="text-amber-600">{$ui("Pending:")}{" "}{stats.pending}</span>
        </div>
      </div>

      {/* Pending Journey Warning Banner */}
      {isPending && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in duration-200">
          <div className="flex items-start gap-2.5">
            <i className="ri-error-warning-fill text-amber-500 text-lg shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold text-amber-900">{$ui("Journey Pending Approval")}</p>
              <p className="text-[11px] text-amber-700 mt-0.5">{$ui("Checklist tasks are in View-Only mode. You can review, start, and approve this candidate's journey directly in the Onboarding Hub.")}</p>
            </div>
          </div>
          <button type="button" onClick={handleOpenHub} className="px-3.5 py-1.5 bg-primary hover:bg-primary text-primary-foreground text-[11px] font-bold rounded-xl shadow-2xs whitespace-nowrap cursor-pointer">{$ui("Open in Onboarding Hub")}</button>
        </div>
      )}

      {/* 4-Stage Onboarding Progression */}
      <CandidateProgressionStages selectedHire={selectedHire} stageStats={stageStats} />
    </div>
  );
});

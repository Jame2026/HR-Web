import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { useNavigate } from "react-router-dom";
import type { OnboardingRequest } from "../../types";
import { initials } from "../../onboardingUtils";

interface OnboardingCardHeaderProps {
  request: OnboardingRequest;
  fullName: string;
  isExpanded: boolean;
  onToggleExpand: (id: string) => void;
  onDeleteRequest: (req: OnboardingRequest) => void;
  onOpenSetupModal: () => void;
  hireDocsCount?: number;
}

export const OnboardingCardHeader = memo(function OnboardingCardHeader({
  request,
  fullName,
  isExpanded,
  onToggleExpand,
  onDeleteRequest,
  onOpenSetupModal,
  hireDocsCount = 0,
}: OnboardingCardHeaderProps) {
  const $ui = useAppUiText();
  const navigate = useNavigate();
  const emp = request.employees;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="w-11 h-11 rounded-2xl bg-primary text-primary-foreground font-extrabold text-sm flex items-center justify-center shrink-0 overflow-hidden shadow-xs">
          {emp?.avatar_url ? (
            <img src={emp.avatar_url} alt="" className="w-full h-full object-cover" />
          ) : (
            initials(emp?.first_name, emp?.last_name)
          )}
        </div>
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-black text-sm text-foreground leading-tight">{fullName}</h3>
            {emp?.candidate_code && (
              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold font-mono bg-blue-50 text-primary border border-blue-200/60 inline-flex items-center gap-1">
                <i className="ri-fingerprint-line text-[11px]" />
                {emp.candidate_code}
              </span>
            )}
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                request.status === "pending" ? "bg-amber-100 text-amber-800" : "bg-blue-50 text-blue-700"
              }`}
            >
              {request.status}
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-muted text-foreground">{$ui("Day")}{request.day_count}
            </span>
            {hireDocsCount > 0 && (
              <span
                className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200/60 inline-flex items-center gap-1"
                title={$ui("{{value0}} document{{value1}} collected in hiring", { value0: (hireDocsCount), value1: (hireDocsCount > 1 ? "s" : "") })}
              >
                <i className="ri-folder-user-line text-[11px]" />
                {hireDocsCount}{$ui("Hire Docs")}</span>
            )}
            {emp?.resume_url && (
              <a
                href={emp.resume_url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200/60 hover:bg-rose-100 inline-flex items-center gap-1"
              >
                <i className="ri-file-pdf-fill" />{$ui("CV")}</a>
            )}
          </div>
          <p className="text-[11px] text-muted-foreground font-semibold mt-1">
            {emp?.role || $ui("Staff")}{" "}{$ui("&middot;")}{" "}{emp?.department || $ui("General")}{" "}{$ui("&middot;")}{" "}{emp?.branches?.name || $ui("HQ")}
            {emp?.location && $ui("· {{value0}}", { value0: (emp.location) })}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenSetupModal}
          className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 border border-blue-200/80 rounded-xl text-xs font-bold text-primary flex items-center gap-1 cursor-pointer transition-colors"
          title={$ui("Set up which requirements are needed for this employee")}
        >
          <i className="ri-settings-4-line" />
          <span>{$ui("Set up Requirements")}</span>
        </button>
        <button
          type="button"
          onClick={() => navigate(`/onboarding-checklist?hire=${request.id}`)}
          className="px-3 py-1.5 bg-muted hover:bg-accent border border-border rounded-xl text-xs font-bold text-foreground flex items-center gap-1 cursor-pointer transition-colors"
        >
          <i className="ri-task-line" />
          <span>{$ui("Checklist")}</span>
        </button>
        <button
          type="button"
          onClick={() => onToggleExpand(request.id)}
          className="px-3 py-1.5 bg-muted hover:bg-accent border border-border rounded-xl text-xs font-bold text-foreground flex items-center gap-1 cursor-pointer transition-colors"
        >
          <span>{isExpanded ? $ui("Collapse") : $ui("Expand")}</span>
          <i className={`ri-arrow-down-s-line text-sm transition-transform ${isExpanded ? "rotate-180" : ""}`} />
        </button>
        <button
          type="button"
          onClick={() => onDeleteRequest(request)}
          className="p-2 bg-muted hover:bg-red-50 text-muted-foreground hover:text-red-500 rounded-xl border border-border transition-colors cursor-pointer"
          title={$ui("Delete Request")}
        >
          <i className="ri-delete-bin-line text-sm" />
        </button>
      </div>
    </div>
  );
});

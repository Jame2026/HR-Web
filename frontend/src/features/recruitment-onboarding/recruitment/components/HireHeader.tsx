import { memo } from "react";
import { useTranslation } from "react-i18next";
import type { HireTab, Candidate, Job, Interview, HiringRequest } from "../types";
import { HireExportMenu } from "./HireExportMenu";
import { HireSettingsDropdown } from "./HireSettingsDropdown";
import { Button } from "@/shared/components/ui/button";

interface HireHeaderProps {
  activeJobsCount: number;
  candidatesCount: number;
  activeTab: HireTab;
  canManage: boolean;
  canManageCandidates?: boolean;
  onOpenCreateJob: () => void;
  onOpenCreateCandidate: () => void;
  onOpenImportCandidates?: () => void;
  onOpenCreateInterview: () => void;
  onOpenCreateRequest?: () => void;
  onOpenManageJd?: () => void;
  onOpenCvBank?: () => void;
  candidates?: Candidate[];
  jobs?: Job[];
  interviews?: Interview[];
  requests?: HiringRequest[];
}

export const HireHeader = memo(function HireHeader({
  activeJobsCount,
  activeTab,
  canManage,
  canManageCandidates,
  onOpenCreateJob,
  onOpenCreateCandidate,
  onOpenImportCandidates,
  onOpenCreateInterview,
  onOpenManageJd,
  onOpenCvBank,
  candidates = [],
  jobs = [],
  interviews = [],
  requests = [],
}: HireHeaderProps) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
      <div>
        <div className="flex items-center gap-2 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
          <span>{t("recruitment.breadcrumb")}</span>
          <i className="ri-arrow-right-s-line" aria-hidden="true" />
          <span className="text-primary">{t("recruitment.hub")}</span>
        </div>
        <h1 className="text-xl sm:text-2xl font-semibold text-foreground tracking-tight flex items-center gap-2.5">
          {t("recruitment.title")}
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-sm bg-primary/10 text-primary tabular-nums">
            {t("recruitment.activeJobs", { count: activeJobsCount })}
          </span>
        </h1>
        <p className="text-[13px] text-muted-foreground mt-1">
          {t("recruitment.subtitle")}
        </p>
      </div>

      {/* Top Action Buttons */}
      <div className="flex items-center gap-2 flex-wrap">
        <HireSettingsDropdown
          onOpenManageJd={onOpenManageJd}
          onOpenCvBank={onOpenCvBank}
          onOpenImportCandidates={onOpenImportCandidates}
        />

        <HireExportMenu
          activeTab={activeTab}
          candidates={candidates}
          jobs={jobs}
          interviews={interviews}
          requests={requests}
        />

        {activeTab === "candidates" && Boolean(canManageCandidates) && (
          <Button type="button" variant="outline" size="sm" onClick={onOpenCreateCandidate}>
            <i className="ri-user-add-line text-sm" aria-hidden="true" />
            <span>{t("recruitment.addCandidate")}</span>
          </Button>
        )}

        {activeTab === "interviews" && (
          <Button type="button" variant="outline" size="sm" onClick={onOpenCreateInterview}>
            <i className="ri-calendar-event-line text-sm" aria-hidden="true" />
            {t("recruitment.scheduleInterview")}
          </Button>
        )}

        {activeTab === "jobs" && canManage && (
          <Button type="button" size="sm" onClick={onOpenCreateJob}>
            <i className="ri-briefcase-line text-sm" aria-hidden="true" />
            {t("recruitment.postNewJob")}
          </Button>
        )}
      </div>
    </div>
  );
});

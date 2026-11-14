import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { useTranslation } from "react-i18next";
import type { Interview } from "../../types";
import { EmptyState } from "../ui";
import { InterviewCard } from "./InterviewCard";
import { isUserInvitedToInterview } from "../../utils/interviewPanelHelper";

interface InterviewsTabContentProps {
  interviews: Interview[];
  onOpenCreateInterview: () => void;
  onOpenFeedback: (interview: Interview) => void;
  onEditInterview: (interview: Interview) => void;
  onDeleteInterview: (id: string) => void;
  myEmployeeId?: string | null;
  actorName?: string | null;
  isAdminOrRecruiter?: boolean;
}

export const InterviewsTabContent = memo(function InterviewsTabContent({
  interviews,
  onOpenCreateInterview,
  onOpenFeedback,
  onEditInterview,
  onDeleteInterview,
  myEmployeeId,
  actorName,
  isAdminOrRecruiter,
}: InterviewsTabContentProps) {
  const $ui = useAppUiText();
  const { t } = useTranslation();
  if (interviews.length === 0) {
    return (
      <EmptyState
        icon="ri-calendar-todo-line"
        title={t("recruitment.interviews.empty.title")}
        description={t("recruitment.interviews.empty.description")}
      >
        <button
          onClick={onOpenCreateInterview}
          className="px-3.5 py-2 bg-primary text-primary-foreground text-xs font-semibold rounded-sm shadow-sm hover:bg-primary transition-colors cursor-pointer"
        >
          {t("recruitment.scheduleInterview")}
        </button>
      </EmptyState>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {interviews.map((iv) => {
        const canFeedback = isUserInvitedToInterview({
          interview: iv,
          candidate: iv.candidates as any,
          myEmployeeId,
          actorName,
          isAdminOrRecruiter,
        });

        return (
          <InterviewCard
            key={iv.id}
            interview={iv}
            onOpenFeedback={onOpenFeedback}
            onEdit={onEditInterview}
            onDelete={onDeleteInterview}
            canFeedback={canFeedback}
          />
        );
      })}
    </div>
  );
});

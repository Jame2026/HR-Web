import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { SECTION_CARD, SECTION_TITLE } from "./createFormStyles";

interface CreateMissionApproverSectionProps {
  supervisorAvatarUrl?: string;
  displayedSupervisorName: string;
  supervisorPosition?: string;
  hodAvatarUrl?: string;
  displayedHodName: string;
  hodPosition?: string;
  isSpecificHod: boolean;
  getApproverInitials: (name: string) => string;
  /** Drop the outer card when a parent already draws it. */
  embedded?: boolean;
}

export const CreateMissionApproverSection: React.FC<CreateMissionApproverSectionProps> = ({
  supervisorAvatarUrl,
  displayedSupervisorName,
  supervisorPosition,
  hodAvatarUrl,
  displayedHodName,
  hodPosition,
  isSpecificHod,
  getApproverInitials,
  embedded = false,
}) => {
  const $ui = useAppUiText();
  return (
    <div className={embedded ? undefined : SECTION_CARD}>
      <h3 className={`${SECTION_TITLE} mb-5`}>{$ui("APPROVER INFORMATION")}</h3>

      <div className="border border-border rounded-md overflow-x-auto text-xs">
        <table className="w-full text-left border-collapse">
          <thead className="bg-muted text-foreground font-semibold border-b border-border select-none">
            <tr>
              <th className="py-2.5 px-4 w-12 text-center">{$ui("No.")}</th>
              <th className="py-2.5 px-4 w-36">{$ui("Approval condition")}</th>
              <th className="py-2.5 px-4 w-40">{$ui("Flow title")}</th>
              <th className="py-2.5 px-4 w-36">{$ui("Flow Type")}</th>
              <th className="py-2.5 px-4">{$ui("Approver")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            <tr className="hover:bg-accent">
              <td className="py-2.5 px-4 text-center text-muted-foreground font-semibold">1</td>
              <td className="py-2.5 px-4 font-bold text-foreground">{$ui("AND")}</td>
              <td className="py-2.5 px-4 text-foreground font-medium">{$ui("Direct Supervisor")}</td>
              <td className="py-2.5 px-4">
                <span className="px-2 py-0.5 rounded bg-muted text-foreground text-[11px] font-medium border border-border">{$ui("Supervisor")}</span>
              </td>
              <td className="py-2.5 px-4">
                <div className="flex items-center gap-2.5 min-w-0">
                  {supervisorAvatarUrl ? (
                    <img
                      src={supervisorAvatarUrl}
                      alt={displayedSupervisorName}
                      className="w-8 h-8 rounded-full object-cover shrink-0 border border-border shadow-2xs"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full border border-border bg-muted flex items-center justify-center shrink-0 overflow-hidden shadow-2xs text-foreground font-bold text-xs">
                      {$ui(getApproverInitials(displayedSupervisorName))}
                    </div>
                  )}
                  <div className="flex flex-col min-w-0">
                    <span className="font-semibold text-xs text-foreground truncate leading-tight">
                      {displayedSupervisorName}
                    </span>
                    {supervisorPosition && (
                      <span className="text-[11px] font-medium text-[#0284c7] dark:text-[#38bdf8] truncate leading-tight">
                        {supervisorPosition}
                      </span>
                    )}
                  </div>
                </div>
              </td>
            </tr>
            <tr className="hover:bg-accent">
              <td className="py-2.5 px-4 text-center text-muted-foreground font-semibold">2</td>
              <td className="py-2.5 px-4 font-bold text-foreground">{$ui("AND")}</td>
              <td className="py-2.5 px-4 text-foreground font-medium">{$ui("Head of Department / HR")}</td>
              <td className="py-2.5 px-4">
                <span className="px-2 py-0.5 rounded bg-muted text-foreground text-[11px] font-medium border border-border">{$ui("HR Admin")}</span>
              </td>
              <td className="py-2.5 px-4">
                <div className="flex items-center gap-2.5 min-w-0">
                  {hodAvatarUrl ? (
                    <img
                      src={hodAvatarUrl}
                      alt={displayedHodName}
                      className="w-8 h-8 rounded-full object-cover shrink-0 border border-border shadow-2xs"
                    />
                  ) : isSpecificHod ? (
                    <div className="w-8 h-8 rounded-full border border-border bg-muted flex items-center justify-center shrink-0 overflow-hidden shadow-2xs text-foreground font-bold text-xs">
                      {$ui(getApproverInitials(displayedHodName))}
                    </div>
                  ) : (
                    <div className="w-8 h-8 rounded-full border border-border bg-sky-50 dark:bg-sky-950/40 text-[#0284c7] dark:text-sky-400 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs font-bold text-xs">
                      <i className="ri-user-star-line text-sm" />
                    </div>
                  )}
                  <div className="flex flex-col min-w-0">
                    <span className="font-semibold text-xs text-foreground truncate leading-tight">
                      {displayedHodName}
                    </span>
                    {hodPosition && (
                      <span className="text-[11px] font-medium text-[#0284c7] dark:text-[#38bdf8] truncate leading-tight">
                        {hodPosition}
                      </span>
                    )}
                  </div>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};


import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { BuEmployeeOption } from "../../../../services/candidateApprovalService";
import type { CandidateApproval } from "../../../../types";

type PanelItem = NonNullable<CandidateApproval["interview_panels"]>[number];

interface InterviewPanelsSectionProps {
  businessUnit?: string;
  panels: PanelItem[];
  buEmployees: BuEmployeeOption[];
  loadingEmployees: boolean;
  hasLegacyMockPanels: boolean;
  interviewsLength: number;
  handleClearLegacyMocks: () => void;
  handleImportInterviews: () => void;
  handleInviteEmployee: (empId: string) => void;
  handleAddCustomPanel: () => void;
  handleNameChange: (idx: number, val: string) => void;
  handleFieldChange: (idx: number, field: "date_time" | "position" | "signature", val: string) => void;
  handleRemovePanel: (index: number) => void;
}

export const InterviewPanelsSection: React.FC<InterviewPanelsSectionProps> = ({
  businessUnit,
  panels,
  buEmployees,
  loadingEmployees,
  hasLegacyMockPanels,
  interviewsLength,
  handleClearLegacyMocks,
  handleImportInterviews,
  handleInviteEmployee,
  handleAddCustomPanel,
  handleNameChange,
  handleFieldChange,
  handleRemovePanel,
}) => {
  const $ui = useAppUiText();
  return (
    <>
      <datalist id="bu-employees-datalist">
        {buEmployees.map((emp) => (
          <option key={emp.id} value={emp.name}>
            {emp.role}{" "}{$ui("&bull;")}{" "}{emp.department}
          </option>
        ))}
      </datalist>

      <div className="pt-2 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <label className="text-xs font-black text-foreground flex items-center gap-1.5">
              <i className="ri-team-line text-sm text-primary" />{$ui("Interview Panels")}</label>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
              {businessUnit || $ui("Business Unit")}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasLegacyMockPanels && (
              <button
                type="button"
                onClick={handleClearLegacyMocks}
                className="text-[10px] text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-2 py-1 rounded-lg font-bold flex items-center gap-1 transition-colors cursor-pointer"
                title={$ui("Remove placeholder mock names")}
              >
                <i className="ri-eraser-line" />{$ui("Clear Placeholder Names")}</button>
            )}

            {interviewsLength > 0 && (
              <button
                type="button"
                onClick={handleImportInterviews}
                className="text-[10px] text-primary bg-blue-50 hover:bg-blue-100 border border-blue-200/80 px-2.5 py-1 rounded-lg font-bold flex items-center gap-1 transition-colors cursor-pointer"
                title={$ui("Fetch completed interview evaluations, auto-mark Signed with end time, and import feedback")}
              >
                <i className="ri-sparkling-line text-xs" />{$ui("Import Evaluated & Scheduled (")}{interviewsLength})
              </button>
            )}

            <div className="relative">
              <select
                disabled={loadingEmployees}
                onChange={(e) => {
                  handleInviteEmployee(e.target.value);
                  e.target.value = "";
                }}
                defaultValue=""
                className="text-[10px] font-bold bg-primary/10 hover:bg-primary/15 text-primary border border-primary/30 rounded-lg px-2.5 py-1 transition-colors cursor-pointer focus:outline-none"
              >
                <option value="" disabled>
                  {loadingEmployees
                    ? $ui("Loading employees...")
                    : $ui("+ Invite {{value0}} Employee ({{value1}})", { value0: (businessUnit || "BU"), value1: (buEmployees.length) })}
                </option>
                {buEmployees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} — {emp.role || emp.department || $ui("Staff")}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleAddCustomPanel}
              className="text-[10px] text-foreground bg-muted hover:bg-accent border border-input px-2.5 py-1 rounded-lg font-bold flex items-center gap-1 transition-colors cursor-pointer"
            >
              <i className="ri-add-line text-xs" />{$ui("Custom Panel")}</button>
          </div>
        </div>

        <div className="border border-border rounded-2xl overflow-hidden bg-white shadow-2xs">
          {panels.length === 0 ? (
            <div className="py-8 text-center text-muted-foreground space-y-2">
              <i className="ri-user-add-line text-2xl text-gray-300" />
              <p className="text-xs font-bold text-muted-foreground">{$ui("No interview panels added yet.")}</p>
              <p className="text-[10px] text-muted-foreground">{$ui("Use the dropdown above to invite employees from")}{" "}
                <span className="font-semibold text-foreground">
                  {businessUnit || $ui("this Business Unit")}
                </span>
                .
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left min-w-[650px]">
                <thead className="bg-muted border-b border-border text-muted-foreground text-[10px] font-bold uppercase tracking-wider">
                  <tr>
                    <th className="p-2.5 pl-3">{$ui("Interview Panel (Employee)")}</th>
                    <th className="p-2.5">{$ui("Date Time")}</th>
                    <th className="p-2.5">{$ui("Position")}</th>
                    <th className="p-2.5">{$ui("Signature")}</th>
                    <th className="p-2.5 text-center w-10">{$ui("Action")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {panels.map((panel, idx) => (
                    <tr key={idx} className="hover:bg-accent transition-colors">
                      <td className="p-2 pl-3">
                        <div className="relative">
                          <input
                            type="text"
                            list="bu-employees-datalist"
                            value={panel.name}
                            placeholder={$ui("Employee name or select from BU...")}
                            onChange={(e) => handleNameChange(idx, e.target.value)}
                            className="w-full p-1.5 rounded-lg border border-border text-xs font-bold focus:outline-none focus:ring-1 focus:ring-primary bg-white"
                          />
                        </div>
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={panel.date_time}
                          placeholder={$ui("e.g. 11 Sep 2026 3:00PM")}
                          onChange={(e) => handleFieldChange(idx, "date_time", e.target.value)}
                          className="w-full p-1.5 rounded-lg border border-border text-xs focus:outline-none focus:ring-1 focus:ring-primary bg-white"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={panel.position}
                          placeholder={$ui("Role / Title")}
                          onChange={(e) => handleFieldChange(idx, "position", e.target.value)}
                          className="w-full p-1.5 rounded-lg border border-border text-xs focus:outline-none focus:ring-1 focus:ring-primary bg-white"
                        />
                      </td>
                      <td className="p-2">
                        <select
                          value={panel.signature || "Verified"}
                          onChange={(e) => handleFieldChange(idx, "signature", e.target.value)}
                          className="p-1.5 rounded-lg border border-border text-xs font-semibold text-blue-900 bg-white focus:outline-none focus:ring-1 focus:ring-primary"
                        >
                          <option value="Verified">{$ui("Verified")}</option>
                          <option value="Signed">{$ui("Signed")}</option>
                          <option value="Pending">{$ui("Pending")}</option>
                        </select>
                      </td>
                      <td className="p-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemovePanel(idx)}
                          className="p-1.5 text-muted-foreground hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          title={$ui("Remove panel member")}
                        >
                          <i className="ri-delete-bin-line text-sm" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

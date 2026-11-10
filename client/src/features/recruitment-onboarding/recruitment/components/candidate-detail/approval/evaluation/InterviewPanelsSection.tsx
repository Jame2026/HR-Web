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
  return (
    <>
      <datalist id="bu-employees-datalist">
        {buEmployees.map((emp) => (
          <option key={emp.id} value={emp.name}>
            {emp.role} &bull; {emp.department}
          </option>
        ))}
      </datalist>

      <div className="pt-2 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <label className="text-xs font-black text-gray-800 flex items-center gap-1.5">
              <i className="ri-team-line text-sm text-[#253C7D]" />
              Interview Panels
            </label>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#253C7D]/10 text-[#253C7D] border border-[#253C7D]/20">
              {businessUnit || "Business Unit"}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasLegacyMockPanels && (
              <button
                type="button"
                onClick={handleClearLegacyMocks}
                className="text-[10px] text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-2 py-1 rounded-lg font-bold flex items-center gap-1 transition-colors cursor-pointer"
                title="Remove placeholder mock names"
              >
                <i className="ri-eraser-line" /> Clear Placeholder Names
              </button>
            )}

            {interviewsLength > 0 && (
              <button
                type="button"
                onClick={handleImportInterviews}
                className="text-[10px] text-[#253C7D] bg-blue-50 hover:bg-blue-100 border border-blue-200/80 px-2.5 py-1 rounded-lg font-bold flex items-center gap-1 transition-colors cursor-pointer"
                title="Fetch completed interview evaluations, auto-mark Signed with end time, and import feedback"
              >
                <i className="ri-sparkling-line text-xs" />
                Import Evaluated & Scheduled ({interviewsLength})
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
                className="text-[10px] font-bold bg-[#253C7D]/10 hover:bg-[#253C7D]/15 text-[#253C7D] border border-[#253C7D]/30 rounded-lg px-2.5 py-1 transition-colors cursor-pointer focus:outline-none"
              >
                <option value="" disabled>
                  {loadingEmployees
                    ? "Loading employees..."
                    : `+ Invite ${businessUnit || "BU"} Employee (${buEmployees.length})`}
                </option>
                {buEmployees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} — {emp.role || emp.department || "Staff"}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleAddCustomPanel}
              className="text-[10px] text-gray-700 bg-gray-100 hover:bg-gray-200 border border-gray-300 px-2.5 py-1 rounded-lg font-bold flex items-center gap-1 transition-colors cursor-pointer"
            >
              <i className="ri-add-line text-xs" /> Custom Panel
            </button>
          </div>
        </div>

        <div className="border border-gray-200 rounded-2xl overflow-hidden bg-white shadow-2xs">
          {panels.length === 0 ? (
            <div className="py-8 text-center text-gray-400 space-y-2">
              <i className="ri-user-add-line text-2xl text-gray-300" />
              <p className="text-xs font-bold text-gray-500">
                No interview panels added yet.
              </p>
              <p className="text-[10px] text-gray-400">
                Use the dropdown above to invite employees from{" "}
                <span className="font-semibold text-gray-600">
                  {businessUnit || "this Business Unit"}
                </span>
                .
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left min-w-[650px]">
                <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 text-[10px] font-bold uppercase tracking-wider">
                  <tr>
                    <th className="p-2.5 pl-3">Interview Panel (Employee)</th>
                    <th className="p-2.5">Date Time</th>
                    <th className="p-2.5">Position</th>
                    <th className="p-2.5">Signature</th>
                    <th className="p-2.5 text-center w-10">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {panels.map((panel, idx) => (
                    <tr key={idx} className="hover:bg-gray-50/60 transition-colors">
                      <td className="p-2 pl-3">
                        <div className="relative">
                          <input
                            type="text"
                            list="bu-employees-datalist"
                            value={panel.name}
                            placeholder="Employee name or select from BU..."
                            onChange={(e) => handleNameChange(idx, e.target.value)}
                            className="w-full p-1.5 rounded-lg border border-gray-200 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-[#253C7D] bg-white"
                          />
                        </div>
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={panel.date_time}
                          placeholder="e.g. 11 Sep 2026 3:00PM"
                          onChange={(e) => handleFieldChange(idx, "date_time", e.target.value)}
                          className="w-full p-1.5 rounded-lg border border-gray-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#253C7D] bg-white"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={panel.position}
                          placeholder="Role / Title"
                          onChange={(e) => handleFieldChange(idx, "position", e.target.value)}
                          className="w-full p-1.5 rounded-lg border border-gray-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#253C7D] bg-white"
                        />
                      </td>
                      <td className="p-2">
                        <select
                          value={panel.signature || "Verified"}
                          onChange={(e) => handleFieldChange(idx, "signature", e.target.value)}
                          className="p-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-blue-900 bg-white focus:outline-none focus:ring-1 focus:ring-[#253C7D]"
                        >
                          <option value="Verified">Verified</option>
                          <option value="Signed">Signed</option>
                          <option value="Pending">Pending</option>
                        </select>
                      </td>
                      <td className="p-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemovePanel(idx)}
                          className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          title="Remove panel member"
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

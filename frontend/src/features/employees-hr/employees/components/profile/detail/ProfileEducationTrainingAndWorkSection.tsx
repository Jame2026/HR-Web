import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";
import type { Employee } from "../../../types";
import { formatDMY } from "../../../dateUtils";

interface Props {
  employee: Employee;
  show: "education" | "experience";
}

export const ProfileEducationTrainingAndWorkSection = memo(function ProfileEducationTrainingAndWorkSection({
  employee,
  show,
}: Props) {
  const $ui = useAppUiText();
  const [showWorkPrivacy, setShowWorkPrivacy] = useState(false);

  const educationHistory = employee.education_history || [];
  const trainingHistory = employee.training_history || [];
  const employmentHistory = employee.employment_history || [];

  return (
    <div className="space-y-6">
      {show === "education" && (
      <>
      {/* 1. Education History Info */}
      <div>
        <h3 className="text-[13px] font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider mb-2.5">{$ui("EDUCATION HISTORY INFO")}</h3>

        <div className="border border-border rounded-sm overflow-x-auto">
          <table className="w-full text-[13px] text-left min-w-[600px]">
            <thead className="bg-muted border-b border-border text-xs font-bold text-foreground">
              <tr>
                <th className="py-2 px-3 w-12 text-center">{$ui("No.")}</th>
                <th className="py-2 px-3">{$ui("Institue")}</th>
                <th className="py-2 px-3">{$ui("Subject")}</th>
                <th className="py-2 px-3">{$ui("Degree")}</th>
                <th className="py-2 px-3">{$ui("Start Date")}</th>
                <th className="py-2 px-3">{$ui("End Date")}</th>
                <th className="py-2 px-3">{$ui("Remark")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-foreground">
              {educationHistory.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-3 text-center text-[13px] text-muted-foreground">{$ui("Empty Education Histories")}</td>
                </tr>
              ) : (
                educationHistory.map((edu, idx) => (
                  <tr key={idx} className="hover:bg-accent">
                    <td className="py-2 px-3 text-center">{idx + 1}</td>
                    <td className="py-2 px-3">{edu.institue || "-"}</td>
                    <td className="py-2 px-3">{edu.subject || "-"}</td>
                    <td className="py-2 px-3">{edu.degree || "-"}</td>
                    <td className="py-2 px-3">{$ui(formatDMY(edu.start_date))}</td>
                    <td className="py-2 px-3">{$ui(formatDMY(edu.end_date))}</td>
                    <td className="py-2 px-3">{edu.remark || "-"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. Tranning History Info */}
      <div>
        <h3 className="text-[13px] font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider mb-2.5">{$ui("TRANNING HISTORY INFO")}</h3>

        <div className="border border-border rounded-sm overflow-x-auto">
          <table className="w-full text-[13px] text-left min-w-[600px]">
            <thead className="bg-muted border-b border-border text-xs font-bold text-foreground">
              <tr>
                <th className="py-2 px-3 w-12 text-center">{$ui("No.")}</th>
                <th className="py-2 px-3">{$ui("Institue")}</th>
                <th className="py-2 px-3">{$ui("Subject")}</th>
                <th className="py-2 px-3">{$ui("Start Date")}</th>
                <th className="py-2 px-3">{$ui("End Date")}</th>
                <th className="py-2 px-3">{$ui("Remark")}</th>
                <th className="py-2 px-3">{$ui("Attachment")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-foreground">
              {trainingHistory.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-3 text-center text-[13px] text-muted-foreground">{$ui("Empty Tranning Histories")}</td>
                </tr>
              ) : (
                trainingHistory.map((tr, idx) => (
                  <tr key={idx} className="hover:bg-accent">
                    <td className="py-2 px-3 text-center">{idx + 1}</td>
                    <td className="py-2 px-3">{tr.institue || "-"}</td>
                    <td className="py-2 px-3">{tr.subject || "-"}</td>
                    <td className="py-2 px-3">{$ui(formatDMY(tr.start_date))}</td>
                    <td className="py-2 px-3">{$ui(formatDMY(tr.end_date))}</td>
                    <td className="py-2 px-3">{tr.remark || "-"}</td>
                    <td className="py-2 px-3">{tr.attachment || "-"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      </>
      )}

      {/* 3. Employment History Info */}
      {show === "experience" && (
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <h3 className="text-[13px] font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider">{$ui("EMPLOYMENT HISTORY INFO")}</h3>
          <button
            type="button"
            onClick={() => setShowWorkPrivacy((prev) => !prev)}
            className="border border-sky-400 text-sky-600 dark:text-sky-400 text-xs px-3 py-0.5 rounded-full font-medium hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer"
          >
            {showWorkPrivacy ? $ui("Hide Privacy") : $ui("Show Privacy")}
          </button>
        </div>

        <div className="border border-border rounded-sm overflow-x-auto">
          <table className="w-full text-[13px] text-left min-w-[700px]">
            <thead className="bg-muted border-b border-border text-xs font-bold text-foreground">
              <tr>
                <th className="py-2 px-3 w-12 text-center">{$ui("No.")}</th>
                <th className="py-2 px-3">{$ui("Company Name")}</th>
                <th className="py-2 px-3">{$ui("Start Date")}</th>
                <th className="py-2 px-3">{$ui("End Date")}</th>
                <th className="py-2 px-3">{$ui("Position")}</th>
                <th className="py-2 px-3">{$ui("Supervisor Name")}</th>
                <th className="py-2 px-3">{$ui("Supervisor phone number")}</th>
                <th className="py-2 px-3">{$ui("Remark")}</th>
                <th className="py-2 px-3">{$ui("Rate")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-foreground">
              {employmentHistory.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-3 text-center text-[13px] text-muted-foreground">{$ui("Empty Employment Histories")}</td>
                </tr>
              ) : (
                employmentHistory.map((work, idx) => (
                  <tr key={idx} className="hover:bg-accent">
                    <td className="py-2 px-3 text-center">{idx + 1}</td>
                    <td className="py-2 px-3">{work.company_name || "-"}</td>
                    <td className="py-2 px-3">{$ui(formatDMY(work.start_date))}</td>
                    <td className="py-2 px-3">{$ui(formatDMY(work.end_date))}</td>
                    <td className="py-2 px-3">{work.designation || "-"}</td>
                    <td className="py-2 px-3">{work.supervisor_name || "-"}</td>
                    <td className="py-2 px-3">
                      {showWorkPrivacy ? work.supervisor_phone_number || "-" : "*****"}
                    </td>
                    <td className="py-2 px-3">{work.remark || "-"}</td>
                    <td className="py-2 px-3">
                      {showWorkPrivacy ? work.rate || "-" : "*****"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}
    </div>
  );
});

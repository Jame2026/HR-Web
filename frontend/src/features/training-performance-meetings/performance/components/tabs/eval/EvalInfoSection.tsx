import { uiText as arrayUiText } from "@/i18n/ui-text";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { EmployeeSearchSelect } from "@/features/employees-hr";
import type { ReviewForm, Employee } from "../../../types";
import { SectionHeader, REVIEW_TYPES } from "./EvalHelpers";

interface Props {
  form: ReviewForm;
  set: <K extends keyof ReviewForm>(key: K, value: ReviewForm[K]) => void;
  setForm: React.Dispatch<React.SetStateAction<ReviewForm>>;
  employees: Employee[];
  evaluators?: Employee[];
  isSelfAssessment?: boolean;
}

export function EvalInfoSection({
  form, set, setForm, employees, evaluators = employees, isSelfAssessment,
}: Props) {
  const $ui = useAppUiText();
  const emp = employees.find((e) => e.id === form.employee_id) || evaluators.find((e) => e.id === form.employee_id);
  const rev = evaluators.find((e) => e.id === form.reviewer_id);

  return (
    <div className="bg-white border border-border rounded-2xl overflow-hidden shadow-sm">
      <div className="h-1 bg-gradient-to-r from-primary via-[#4f8ef7] to-primary" />
      <div className="p-6">
        <SectionHeader number={1} title={$ui("Employee Information")} icon="ri-user-3-line" />

        {/* Review Type — prominent selector */}
        <div className="mb-5">
          <label className="block text-[12px] font-semibold text-muted-foreground mb-2 uppercase tracking-wide">{$ui("Review Type")}</label>
          <div className="flex flex-wrap gap-2">
            {REVIEW_TYPES.map((t) => (
              <button key={t} type="button" onClick={() => set("review_type", t)}
                className={`px-4 py-2 rounded-full text-[12px] font-semibold border transition-all cursor-pointer ${
                  form.review_type === t
                    ? "bg-primary text-primary-foreground border-primary shadow-md"
                    : "bg-white text-muted-foreground border-border hover:border-primary hover:text-primary"
                }`}>
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-[12px] font-semibold text-foreground mb-1.5">
              {isSelfAssessment ? $ui("Employee (You) *") : $ui("Employee *")}
            </label>
            {isSelfAssessment ? (
              <div className="px-3.5 py-2.5 bg-muted border border-border rounded-xl text-[13px] font-semibold text-foreground flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <i className="ri-user-smile-line text-primary" />
                  {emp ? $ui("{{value0}} {{value1}}", { value0: (emp.last_name), value1: (emp.first_name) }) : $ui("You")}
                </span>
                <span className="text-[11px] font-normal text-muted-foreground bg-white px-2 py-0.5 rounded-md border border-border">{$ui("Locked")}</span>
              </div>
            ) : (
              <EmployeeSearchSelect
                employees={employees}
                value={form.employee_id}
                onChange={(id) => {
                  const targetEmp = employees.find((e) => e.id === id);
                  setForm((p) => ({
                    ...p,
                    employee_id: id,
                    reviewer_id: targetEmp?.reports_to || (p.reviewer_id === id ? "" : p.reviewer_id),
                  }));
                }}
              />
            )}
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-foreground mb-1.5">{$ui("Manager / Evaluator *")}{emp?.reports_to && <span className="text-emerald-600 font-normal">{$ui("(From Reporting Line)")}</span>}
            </label>
            <EmployeeSearchSelect employees={evaluators} value={form.reviewer_id}
              onChange={(id) => set("reviewer_id", id)} excludeIds={[form.employee_id]} placeholder={$ui("Search evaluator...")} />
          </div>
        </div>

        {emp && (
          <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: "Department", value: emp.department, icon: "ri-building-line" },
              { label: "Position", value: emp.role, icon: "ri-briefcase-line" },
              ...(emp.employee_code ? [{ label: "Employee ID", value: emp.employee_code, icon: "ri-id-card-line" }] : []),
              ...(rev ? [{
                label: "Evaluator",
                value: `${rev.last_name} ${rev.first_name}${rev.id === emp.reports_to || rev.is_direct_manager ? " (Direct Manager)" : ""}`,
                icon: "ri-user-star-line"
              }] : []),
            ].map(({ label, value, icon }) => (
              <div key={label} className="flex items-center gap-3 bg-gradient-to-br from-gray-50 to-blue-50/30 border border-border rounded-xl px-4 py-3">
                <i className={`${icon} text-primary/60 text-[16px]`} />
                <div>
                  <p className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wide">{$ui(label)}</p>
                  <p className="text-[13px] font-semibold text-foreground mt-0.5">{value || "—"}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
          <div>
            <label className="block text-[12px] font-semibold text-foreground mb-1.5">{$ui("Quarter")}</label>
            <select value={form.quarter} onChange={(e) => set("quarter", e.target.value)}
              className="w-full px-3 py-2.5 border border-border rounded-xl text-[13px] focus:outline-none focus:border-primary cursor-pointer bg-muted hover:border-primary/50 transition-colors">
              {["Q1","Q2","Q3","Q4"].map((q) => <option key={arrayUiText(q)}>{arrayUiText(q)}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-foreground mb-1.5">{$ui("Year")}</label>
            <select value={form.year} onChange={(e) => set("year", parseInt(e.target.value))}
              className="w-full px-3 py-2.5 border border-border rounded-xl text-[13px] focus:outline-none focus:border-primary cursor-pointer bg-muted hover:border-primary/50 transition-colors">
              {[2026,2025,2024].map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-foreground mb-1.5">{$ui("Evaluation Date")}</label>
            <input type="date" value={form.evaluation_date} onChange={(e) => set("evaluation_date", e.target.value)}
              className="w-full px-3 py-2.5 border border-border rounded-xl text-[13px] focus:outline-none focus:border-primary bg-muted" />
          </div>
        </div>
        <div className="mt-3">
          <label className="block text-[12px] font-semibold text-foreground mb-1.5">{$ui("Evaluation Period")}</label>
          <input type="text" value={form.evaluation_period} onChange={(e) => set("evaluation_period", e.target.value)}
            placeholder={$ui("e.g. January – March 2026")}
            className="w-full px-3 py-2.5 border border-border rounded-xl text-[13px] focus:outline-none focus:border-primary bg-muted" />
        </div>

      </div>
    </div>
  );
}

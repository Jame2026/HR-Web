import { memo } from "react";
import type { Candidate } from "../../types";

interface EmploymentTermsCardGridProps {
  candidate: Candidate;
}

export const EmploymentTermsCardGrid = memo(function EmploymentTermsCardGrid({
  candidate,
}: EmploymentTermsCardGridProps) {
  return (
    <div className="space-y-3 pt-4 border-t border-slate-100">
      <div className="flex items-center gap-2">
        <i className="ri-calendar-check-line text-emerald-600 text-sm" />
        <h4 className="text-xs font-black text-slate-600 uppercase tracking-wider">
          3. Employment Terms, Schedule &amp; Contract
        </h4>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Working Hour */}
        <div className="p-3 bg-slate-50/70 rounded-2xl border border-slate-100">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">
            Working Hour
          </span>
          <p className="text-xs font-bold text-slate-800 mt-1">
            {candidate.working_hour || <span className="text-slate-400 font-normal italic">Not recorded</span>}
          </p>
        </div>

        {/* Total Working Day */}
        <div className="p-3 bg-slate-50/70 rounded-2xl border border-slate-100">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">
            Total Working Day
          </span>
          <p className="text-xs font-bold text-slate-800 mt-1">
            {candidate.total_working_days || <span className="text-slate-400 font-normal italic">Not recorded</span>}
          </p>
        </div>

        {/* Full Time / Part Time */}
        <div className="p-3 bg-slate-50/70 rounded-2xl border border-slate-100">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">
            Full Time / Part Time
          </span>
          <p className="text-xs font-bold text-slate-800 mt-1">
            {candidate.employment_type || "Full Time"}
          </p>
        </div>

        {/* Start Date */}
        <div className="p-3 bg-slate-50/70 rounded-2xl border border-slate-100">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">
            Start Date
          </span>
          <p className="text-xs font-bold text-slate-800 mt-1">
            {candidate.start_date || <span className="text-slate-400 font-normal italic">Not scheduled</span>}
          </p>
        </div>

        {/* Line Manager */}
        <div className="p-3 bg-slate-50/70 rounded-2xl border border-slate-100">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">
            Line Manager
          </span>
          <p className="text-xs font-bold text-slate-800 mt-1">
            {candidate.line_manager || <span className="text-slate-400 font-normal italic">Not assigned</span>}
          </p>
        </div>

        {/* Type of Contract */}
        <div className="p-3 bg-slate-50/70 rounded-2xl border border-slate-100">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">
            Type of Contract
          </span>
          <p className="text-xs font-bold text-slate-800 mt-1">
            {candidate.contract_type || "FDC"}
          </p>
        </div>

        {/* Date End of FDC */}
        <div className="p-3 bg-slate-50/70 rounded-2xl border border-slate-100">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">
            Date End of FDC
          </span>
          <p className="text-xs font-bold text-slate-800 mt-1">
            {candidate.fdc_end_date || <span className="text-slate-400 font-normal italic">N/A</span>}
          </p>
        </div>

        {/* Status (probation, intern) */}
        <div className="p-3 bg-slate-50/70 rounded-2xl border border-slate-100">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">
            Status (probation, intern)
          </span>
          <div className="mt-1">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-extrabold capitalize">
              {candidate.hiring_status || "Probation"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
});

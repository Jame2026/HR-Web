import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Candidate } from "../../../types";
import { formatRelative, initials } from "../../../hireUtils";

interface CandidateCvBankListProps {
  candidates: Candidate[];
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  formatFilter: string;
  setFormatFilter: (f: string) => void;
  stageFilter: string;
  setStageFilter: (s: string) => void;
  onPreview: (c: Candidate) => void;
  onReupload: (candidateId: string, file: File) => void;
}

export const CandidateCvBankList = memo(function CandidateCvBankList({
  candidates,
  searchQuery,
  setSearchQuery,
  formatFilter,
  setFormatFilter,
  stageFilter,
  setStageFilter,
  onPreview,
  onReupload,
}: CandidateCvBankListProps) {
  const $ui = useAppUiText();
  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-muted">
      {/* Search & Filters */}
      <div className="p-4 bg-white border-b border-border flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
        <div className="relative flex-1 w-full">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={$ui("Search candidate name, role, skills, or email...")}
            className="w-full pl-8 pr-3 py-1.5 bg-muted border border-border rounded-xl text-xs font-medium text-foreground focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            value={formatFilter}
            onChange={(e) => setFormatFilter(e.target.value)}
            className="px-2.5 py-1.5 bg-muted border border-border rounded-xl text-xs font-semibold text-foreground focus:outline-none cursor-pointer"
          >
            <option value="all">{$ui("All File Formats")}</option>
            <option value="pdf">{$ui("PDF Documents (.pdf)")}</option>
            <option value="word">{$ui("Word Files (.doc, .docx)")}</option>
            <option value="image">{$ui("Scanned/Images (.png, .jpg)")}</option>
          </select>

          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className="px-2.5 py-1.5 bg-muted border border-border rounded-xl text-xs font-semibold text-foreground focus:outline-none cursor-pointer"
          >
            <option value="all">{$ui("All Stages")}</option>
            <option value="applied">{$ui("CV Received")}</option>
            <option value="screening">{$ui("Screening")}</option>
            <option value="interview">{$ui("Interviewing")}</option>
            <option value="offer">{$ui("Offer Extended")}</option>
            <option value="hired">{$ui("Hired")}</option>
          </select>
        </div>
      </div>

      {/* CV Records Table */}
      <div className="flex-1 overflow-y-auto p-4">
        {candidates.length === 0 ? (
          <div className="py-16 text-center text-muted-foreground">
            <i className="ri-folder-user-line text-4xl mb-2 text-slate-300 block" />
            <p className="text-sm font-bold text-foreground">{$ui("No Candidate CVs Found")}</p>
            <p className="text-xs text-muted-foreground mt-1">{$ui("No uploaded resumes match the active filters.")}</p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-border shadow-2xs overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-muted text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                  <th className="px-4 py-3">{$ui("Candidate")}</th>
                  <th className="px-4 py-3">{$ui("Applied Position")}</th>
                  <th className="px-4 py-3">{$ui("Document / File")}</th>
                  <th className="px-4 py-3">{$ui("Uploaded")}</th>
                  <th className="px-4 py-3 text-right">{$ui("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-xs">
                {candidates.map((c) => {
                  const ext = (c.resume_name || c.resume_url || "").split(".").pop()?.toLowerCase() || "pdf";
                  return (
                    <tr key={c.id} className="hover:bg-accent transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 font-bold text-xs flex items-center justify-center shrink-0 border border-blue-100">
                            {initials(c.full_name)}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-foreground truncate">{c.full_name}</p>
                            <p className="text-[11px] text-muted-foreground truncate">{c.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-foreground">
                          {c.job_title || c.position || c.job_postings?.title || $ui("General Application")}
                        </p>
                        <span className="text-[10px] font-semibold text-blue-700 bg-blue-50 px-1.5 py-0.2 rounded">
                          {c.stage}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-muted text-foreground uppercase">
                            {ext}
                          </span>
                          <span className="text-[11px] text-foreground truncate max-w-[160px]" title={c.resume_name || $ui("Resume")}>
                            {c.resume_name || $ui("Candidate_CV.pdf")}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[11px] text-muted-foreground whitespace-nowrap">
                        {formatRelative(c.applied_at)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onPreview(c)}
                            className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                          >
                            <i className="ri-eye-line text-xs" />
                            <span>{$ui("Preview")}</span>
                          </button>
                          <label className="p-1 rounded-lg hover:bg-accent text-muted-foreground hover:text-foreground transition-colors cursor-pointer" title={$ui("Replace / Update CV")}>
                            <i className="ri-upload-2-line text-xs" />
                            <input
                              type="file"
                              accept=".pdf,.docx,.doc,.png,.jpg,.jpeg,.webp"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) onReupload(c.id, f);
                              }}
                            />
                          </label>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
});

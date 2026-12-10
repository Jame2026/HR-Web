import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";
import type { Job } from "../../types";

interface SubmitApplicationModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidateName: string;
  candidateSource?: string;
  jobs: Job[];
  onAddApplication: (jobPostingId: string, source?: string, notes?: string) => Promise<boolean>;
}

export const SubmitApplicationModal = memo(function SubmitApplicationModal({
  isOpen,
  onClose,
  candidateName,
  candidateSource,
  jobs,
  onAddApplication,
}: SubmitApplicationModalProps) {
  const $ui = useAppUiText();
  const [selectedJobId, setSelectedJobId] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedJobId) return;
    setSubmitting(true);
    const ok = await onAddApplication(selectedJobId, candidateSource, notes);
    setSubmitting(false);
    if (ok) {
      setSelectedJobId("");
      setNotes("");
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl p-6 border border-border animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-3 border-b border-border mb-4">
          <div>
            <h4 className="text-sm font-bold text-foreground">{$ui("Submit for Another Vacancy")}</h4>
            <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Reuses")}{candidateName}{$ui("'s profile without re-entry")}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg text-muted-foreground hover:text-foreground flex items-center justify-center cursor-pointer"
          >
            <i className="ri-close-line" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Target Vacancy Opening")}<span className="text-rose-500">*</span>
            </label>
            <select
              required
              value={selectedJobId}
              onChange={(e) => setSelectedJobId(e.target.value)}
              className="w-full px-3.5 py-2 bg-muted border border-border rounded-xl text-xs font-bold text-foreground focus:outline-none focus:border-primary cursor-pointer"
            >
              <option value="">{$ui("Select vacancy...")}</option>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title} ({j.department})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Application Notes / Justification")}</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={$ui("Why is candidate being considered for this position...")}
              className="w-full px-3.5 py-2 bg-muted border border-border rounded-xl text-xs font-medium text-foreground focus:outline-none focus:border-primary"
            />
          </div>

          <div className="pt-3 flex items-center justify-end gap-2 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 text-xs font-bold text-foreground hover:bg-accent rounded-xl cursor-pointer"
            >{$ui("Cancel")}</button>
            <button
              type="submit"
              disabled={submitting || !selectedJobId}
              className="px-4 py-1.5 text-xs font-bold bg-primary hover:bg-primary text-primary-foreground rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50"
            >
              {submitting ? $ui("Submitting...") : $ui("Submit Application")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
});

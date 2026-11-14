interface ReasonFieldsProps {
  id: string;
  reasons: string[];
  selectedReasonPreset: string;
  setSelectedReasonPreset: (value: string) => void;
  customReason: string;
  setCustomReason: (value: string) => void;
  remark: string;
  setRemark: (value: string) => void;
}

export function CreateTimeRequestReasonFields({
  id, reasons, selectedReasonPreset, setSelectedReasonPreset,
  customReason, setCustomReason, remark, setRemark,
}: Readonly<ReasonFieldsProps>) {
  return <>
          {/* Section 6: Reason & Justification */}
          <div className="space-y-1.5">
            <label htmlFor={`${id}-preset`} className="text-xs font-bold text-gray-700 dark:text-slate-300">
              Reason Preset <span className="text-rose-500">*</span>
            </label>
            <select
              id={`${id}-preset`}
              value={selectedReasonPreset}
              onChange={(e) => setSelectedReasonPreset(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-gray-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#253C7D]/20 dark:focus:ring-sky-500/20"
            >
              {reasons.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor={`${id}-reason`} className="text-xs font-bold text-gray-700 dark:text-slate-300">
              Detailed Reason / Justification
            </label>
            <textarea
              id={`${id}-reason`}
              rows={2}
              value={customReason}
              onChange={(e) => setCustomReason(e.target.value)}
              placeholder="Add specific detail or context for the supervisor..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-gray-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#253C7D]/20 dark:focus:ring-sky-500/20 resize-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor={`${id}-remark`} className="text-xs font-bold text-gray-700 dark:text-slate-300">
              Internal HR Remark (Optional)
            </label>
            <input
              id={`${id}-remark`}
              type="text"
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              placeholder="e.g. Approved verbal request from branch head"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-gray-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#253C7D]/20 dark:focus:ring-sky-500/20"
            />
          </div>

  </>;
}

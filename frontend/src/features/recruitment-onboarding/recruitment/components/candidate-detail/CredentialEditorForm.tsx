import { memo } from "react";

interface CredentialEditorFormProps {
  eduValue: string;
  expValue: string;
  onEduChange: (value: string) => void;
  onExpChange: (value: string) => void;
  onAutoClean: () => void;
}

export const CredentialEditorForm = memo(function CredentialEditorForm({
  eduValue,
  expValue,
  onEduChange,
  onExpChange,
  onAutoClean,
}: CredentialEditorFormProps) {
  return (
    <div className="space-y-4 bg-slate-50/90 p-5 rounded-3xl border border-slate-200 shadow-inner">
      <div className="flex items-center justify-between pb-3 border-b border-slate-200/80">
        <div>
          <span className="text-xs font-black text-slate-800 uppercase tracking-wider">
            Credential Format Editor
          </span>
          <p className="text-[11px] text-slate-500">
            Format per line: <span className="font-mono text-slate-700">Degree or Role – Institution or Company (Year)</span>
          </p>
        </div>
        <button
          type="button"
          onClick={onAutoClean}
          className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all shadow-2xs"
        >
          <i className="ri-magic-line text-indigo-600" />
          <span>Auto-Format Clean Items</span>
        </button>
      </div>

      <div>
        <label className="text-[11px] font-black text-slate-700 uppercase tracking-wider block mb-1.5">
          Education Background
        </label>
        <textarea
          rows={3}
          value={eduValue}
          onChange={(e) => onEduChange(e.target.value)}
          placeholder="Degree / Major – Institution (Year)"
          className="w-full p-3.5 bg-white border border-slate-200 rounded-2xl text-xs font-medium text-slate-900 focus:outline-none focus:border-[#253C7D] focus:ring-2 focus:ring-indigo-100 font-mono leading-relaxed"
        />
      </div>

      <div>
        <label className="text-[11px] font-black text-slate-700 uppercase tracking-wider block mb-1.5">
          Work Experience History (Optional)
        </label>
        <textarea
          rows={3}
          value={expValue}
          onChange={(e) => onExpChange(e.target.value)}
          placeholder="Position – Company (Year)"
          className="w-full p-3.5 bg-white border border-slate-200 rounded-2xl text-xs font-medium text-slate-900 focus:outline-none focus:border-[#253C7D] focus:ring-2 focus:ring-indigo-100 font-mono leading-relaxed"
        />
      </div>
    </div>
  );
});

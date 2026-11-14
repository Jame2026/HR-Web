import { useUiText as useAppUiText } from "@/hooks/useUiText";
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
  const $ui = useAppUiText();
  return (
    <div className="space-y-4 bg-muted p-5 rounded-sm border border-border shadow-inner">
      <div className="flex items-center justify-between pb-3 border-b border-border">
        <div>
          <span className="text-xs font-black text-foreground uppercase tracking-wider">{$ui("Credential Format Editor")}</span>
          <p className="text-[11px] text-muted-foreground">{$ui("Format per line:")}<span className="font-mono text-foreground">{$ui("Degree or Role – Institution or Company (Year)")}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={onAutoClean}
          className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-sm text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all shadow-2xs"
        >
          <i className="ri-magic-line text-indigo-600" />
          <span>{$ui("Auto-Format Clean Items")}</span>
        </button>
      </div>

      <div>
        <label className="text-[11px] font-black text-foreground uppercase tracking-wider block mb-1.5">{$ui("Education Background")}</label>
        <textarea
          rows={3}
          value={eduValue}
          onChange={(e) => onEduChange(e.target.value)}
          placeholder={$ui("Degree / Major – Institution (Year)")}
          className="w-full p-3.5 bg-white border border-border rounded-sm text-xs font-medium text-foreground focus:outline-none focus:border-primary focus:ring-2 focus:ring-indigo-100 font-mono leading-relaxed"
        />
      </div>

      <div>
        <label className="text-[11px] font-black text-foreground uppercase tracking-wider block mb-1.5">{$ui("Work Experience History (Optional)")}</label>
        <textarea
          rows={3}
          value={expValue}
          onChange={(e) => onExpChange(e.target.value)}
          placeholder={$ui("Position – Company (Year)")}
          className="w-full p-3.5 bg-white border border-border rounded-sm text-xs font-medium text-foreground focus:outline-none focus:border-primary focus:ring-2 focus:ring-indigo-100 font-mono leading-relaxed"
        />
      </div>
    </div>
  );
});

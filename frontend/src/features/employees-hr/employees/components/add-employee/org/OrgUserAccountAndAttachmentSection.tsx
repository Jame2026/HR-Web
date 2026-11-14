import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useId } from "react";
import "../personal/historyEntry.css";
import type { EmployeeFormState } from "../../../types";

interface OrgUserAccountAndAttachmentSectionProps {
  form: EmployeeFormState;
  onChange: (field: keyof EmployeeFormState, value: any) => void;
}

export const OrgUserAccountAndAttachmentSection = memo(
  function OrgUserAccountAndAttachmentSection({
    form,
    onChange,
  }: OrgUserAccountAndAttachmentSectionProps) {
  const $ui = useAppUiText();
    const attachmentId = useId();

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files.length > 0) {
        const file = e.target.files[0];
        const newDoc = {
          name: file.name,
          url: URL.createObjectURL(file),
          size: file.size,
          type: file.type,
          uploaded_at: new Date().toISOString(),
        };
        const currentDocs = form.documents || [];
        onChange("documents", [...currentDocs, newDoc]);
      }
    };

    return (
      <div className="space-y-4 pt-4 border-t border-border">
        {/* 1. User Account */}
        <div className="space-y-3">
          <h3 className="text-[12px] font-bold text-primary uppercase tracking-wider">{$ui("User Account")}</h3>

          <fieldset className="min-w-0 border border-border p-3">
            <legend className="px-1 text-xs font-semibold text-foreground">{$ui("Select Your Account Status")}</legend>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
                <input
                  type="radio"
                  name="account_status_option"
                  checked={form.send_invite !== true}
                  onChange={() => onChange("send_invite", false)}
                  className="w-4 h-4 text-primary focus:ring-primary border-input cursor-pointer"
                />
                <span>{$ui("None")}</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
                <input
                  type="radio"
                  name="account_status_option"
                  checked={form.send_invite === true}
                  onChange={() => onChange("send_invite", true)}
                  className="w-4 h-4 text-primary focus:ring-primary border-input cursor-pointer"
                />
                <span>{$ui("Existing User Account")}</span>
              </label>
            </div>
          </fieldset>
        </div>

        {/* 2. Attachment Info */}
        <div className="employee-history-entry space-y-3 pt-4 border-t border-border">
          <h3 className="text-[12px] font-bold text-primary uppercase tracking-wider">{$ui("Attachment Info")}</h3>

          <div className="space-y-1">
            <label htmlFor={attachmentId} className="block text-xs font-semibold text-foreground">{$ui("Attachment")}</label>
            <div className="min-w-0">
              <label
                htmlFor={attachmentId}
                className="w-full border border-dashed border-input hover:border-slate-400 rounded-none px-3 py-2 text-center cursor-pointer transition-colors bg-muted hover:bg-accent flex flex-wrap items-center justify-center gap-2"
              >
                <i className="ri-upload-cloud-line text-base text-muted-foreground" />
                <span className="text-xs text-muted-foreground font-normal">{$ui("Drop file here or")}<span className="text-primary font-medium">{$ui("Browse")}</span>
                </span>
                <input
                  id={attachmentId}
                  type="file"
                  onChange={handleFileSelect}
                  className="hidden"
                />
              </label>

              {form.documents && form.documents.length > 0 && (
                <div className="mt-2 space-y-1">
                  {form.documents.map((doc, idx) => (
                    <div
                      key={idx}
                      className="flex min-w-0 items-center justify-between gap-2 px-3 py-1.5 rounded-none bg-white border border-border text-xs"
                    >
                      <span className="font-medium text-foreground truncate">{doc.name}</span>
                      <button
                        type="button"
                        aria-label={$ui("Remove attachment {{value0}}", { value0: (doc.name) })}
                        onClick={() => {
                          const updated = form.documents?.filter((_, i) => i !== idx);
                          onChange("documents", updated);
                        }}
                        className="text-muted-foreground hover:text-rose-600 ml-2"
                      >
                        <i className="ri-close-line text-xs" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }
);

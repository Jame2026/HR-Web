import { useUiText } from "@/hooks/useUiText";
import { AttachmentField } from "@/shared/components/ui/AttachmentPicker";

interface Props {
  formId: string;
  selectedFiles: File[];
  setSelectedFiles: (files: File[]) => void;
  disabled: boolean;
}

export function TimeRequestAttachmentSection({ formId, selectedFiles, setSelectedFiles, disabled }: Readonly<Props>) {
  const $ui = useUiText();
  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-4">
      <h2 className="text-sm font-bold text-[#0077b6] dark:text-sky-400 uppercase tracking-wider">{$ui("ATTACHMENT INFO")}</h2>
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-start">
        <label htmlFor={`${formId}-attachment`} className="pt-3 text-xs font-semibold text-foreground">
          {$ui("Attachment")} <span className="text-rose-500">*</span>
        </label>
        <div className="sm:col-span-3 min-w-0">
          <AttachmentField id={`${formId}-attachment`} files={selectedFiles} onChange={setSelectedFiles} disabled={disabled} />
        </div>
      </div>
    </fieldset>
  );
}

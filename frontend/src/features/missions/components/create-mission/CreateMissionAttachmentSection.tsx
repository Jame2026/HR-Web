import { useUiText } from "@/hooks/useUiText";
import { AttachmentField } from "@/shared/components/ui/AttachmentPicker";
import { FieldRow, SECTION_CARD, SECTION_TITLE } from "./createFormStyles";

type Props = { required?: boolean; single?: boolean; files: File[]; onChange: (files: File[]) => void };

export function CreateMissionAttachmentSection({ required, single, files, onChange }: Props) {
  const $ui = useUiText();
  return (
    <div className={SECTION_CARD}>
      <h2 className={`${SECTION_TITLE} mb-5`}>{$ui("ATTACHMENT INFO")}{required && <span className="text-rose-500 ml-1">*</span>}</h2>
      <FieldRow label={$ui("Attachment")} required={required}>
        <AttachmentField files={files} onChange={onChange} single={single} />
      </FieldRow>
    </div>
  );
}

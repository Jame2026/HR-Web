import { memo } from "react";
import type { EmployeePersonalAttachment } from "../../../types";
import { AttachmentRow } from "@/shared/components/ui/AttachmentRow";

interface PersonalAttachmentItemProps {
  fileItem: EmployeePersonalAttachment | string;
  idx: number;
  onRemove: (idx: number) => void;
}

export const PersonalAttachmentItem = memo(function PersonalAttachmentItem({
  fileItem,
  idx,
  onRemove,
}: PersonalAttachmentItemProps) {
  const isObj = typeof fileItem === "object" && fileItem !== null;
  const name = isObj ? fileItem.name : String(fileItem);
  const url = isObj ? fileItem.url : "";
  const size = isObj ? fileItem.size : undefined;
  const type = isObj ? (fileItem as { type?: string }).type : undefined;

  return (
    <AttachmentRow
      name={name}
      url={url}
      size={size}
      type={type}
      onRemove={() => onRemove(idx)}
    />
  );
});

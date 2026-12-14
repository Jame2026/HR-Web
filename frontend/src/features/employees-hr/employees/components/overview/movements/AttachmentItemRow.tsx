import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { MovementAttachmentItem } from "./movementAttachmentTypes";
import { AttachmentRow } from "@/shared/components/ui/AttachmentRow";

interface AttachmentItemRowProps {
  item: MovementAttachmentItem;
  onDelete: (id: string) => void;
}

export const AttachmentItemRow = memo(function AttachmentItemRow({
  item,
  onDelete,
}: AttachmentItemRowProps) {
  const $ui = useAppUiText();
  return (
    <AttachmentRow
      name={item.name}
      url={item.url}
      sizeLabel={item.sizeText}
      removeLabel={$ui("Remove attachment")}
      onRemove={() => onDelete(item.id)}
    />
  );
});

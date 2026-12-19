import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { OvertimeTypeEntry } from "./OvertimeTypeForm";

interface OvertimeTypeRowProps {
  item: OvertimeTypeEntry;
  number: number;
  canManage: boolean;
  disabled: boolean;
  onEdit: () => void;
  onDelete: () => void;
}

export function OvertimeTypeRow({
  item, number, canManage, disabled, onEdit, onDelete,
}: Readonly<OvertimeTypeRowProps>) {
  const ui = useAppUiText();
  return (
    <tr className="hover:bg-muted/40">
      <td className="px-4 py-3 text-center text-muted-foreground">{number}</td>
      <td className="whitespace-nowrap px-4 py-3">{item.code}</td>
      <th scope="row" className="min-w-44 px-4 py-3 font-medium">{item.name}</th>
      <td className="px-4 py-3 text-center tabular-nums">{item.rate}x</td>
      <td className="min-w-32 px-4 py-3 text-muted-foreground">{item.remark || "\u2014"}</td>
      {canManage && (
        <td className="px-3 py-2">
          <div className="flex justify-center gap-1">
            <button type="button" disabled={disabled} onClick={onEdit} title={ui("Edit")} aria-label={ui("Edit")}
              className="size-8 cursor-pointer rounded-lg text-muted-foreground hover:bg-muted hover:text-primary disabled:opacity-40">
              <i className="ri-pencil-line text-sm" />
            </button>
            <button type="button" disabled={disabled} onClick={onDelete} title={ui("Delete")} aria-label={ui("Delete")}
              className="size-8 cursor-pointer rounded-lg text-muted-foreground hover:bg-muted hover:text-destructive disabled:opacity-40">
              <i className="ri-delete-bin-line text-sm" />
            </button>
          </div>
        </td>
      )}
    </tr>
  );
}

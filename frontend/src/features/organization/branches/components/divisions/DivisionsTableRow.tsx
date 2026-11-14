import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { DivisionActionMenu } from "./DivisionActionMenu";
import type { Division } from "../../types";

interface Props {
  division: Division;
  index: number;
  canManage: boolean;
  onView: (div: Division) => void;
  onEdit: (div: Division) => void;
  onToggleStatus: (div: Division) => void;
  onDelete: (div: Division) => void;
}

export const DivisionsTableRow = memo(function DivisionsTableRow({
  division,
  index,
  canManage,
  onView,
  onEdit,
  onToggleStatus,
  onDelete,
}: Props) {
  const $ui = useAppUiText();
  const isDisabled = division.status === "disabled";

  return (
    <tr className="hover:bg-accent transition-colors">
      <td className="py-3 px-6 font-normal text-foreground">
        {index + 1}
      </td>
      <td className="py-3 px-6">
        <div className="flex flex-col items-start gap-1">
          <span className="font-semibold uppercase text-foreground">
            {division.name}
          </span>
          {isDisabled && (
            <span className="inline-block px-1.5 py-0.5 bg-[#f0ad4e] text-white text-[9.5px] font-semibold rounded leading-none shadow-2xs">{$ui("Disabled")}</span>
          )}
        </div>
      </td>
      <td className="py-3 px-6 text-foreground">
        {division.head_of_division_name || "—"}
      </td>
      <td className="py-3 px-6 text-right">
        {canManage && (
          <DivisionActionMenu
            division={division}
            onView={onView}
            onEdit={onEdit}
            onToggleStatus={onToggleStatus}
            onDelete={onDelete}
          />
        )}
      </td>
    </tr>
  );
});

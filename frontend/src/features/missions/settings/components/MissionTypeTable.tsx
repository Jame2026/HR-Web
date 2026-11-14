import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { MissionTypeOption } from "../../types";
import { MissionTypeActionMenu } from "./MissionTypeActionMenu";

interface MissionTypeTableProps {
  types: MissionTypeOption[];
  activeActionId: string | null;
  onToggleAction: (id: string) => void;
  onCloseAction: () => void;
  onEdit: (t: MissionTypeOption) => void;
  onToggleStatus: (t: MissionTypeOption) => void;
  onDelete: (id: string) => void;
}

export const MissionTypeTable: React.FC<MissionTypeTableProps> = ({
  types,
  activeActionId,
  onToggleAction,
  onCloseAction,
  onEdit,
  onToggleStatus,
  onDelete,
}) => {
  const $ui = useAppUiText();
  return (
    <div className="border border-border rounded-md overflow-x-auto text-xs bg-white shadow-2xs">
      <table className="w-full text-left border-collapse">
        <thead className="bg-muted text-foreground font-semibold border-b border-border select-none">
          <tr>
            <th className="py-2.5 px-4 w-12 text-center">{$ui("No.")}</th>
            <th className="py-2.5 px-4 w-32">
              <div className="inline-flex items-center gap-1 cursor-pointer">
                <span>{$ui("Code")}</span>
                <i className="ri-arrow-up-down-line text-muted-foreground text-[10px]" />
              </div>
            </th>
            <th className="py-2.5 px-4">
              <div className="inline-flex items-center gap-1 cursor-pointer">
                <span>{$ui("Mission Type Name")}</span>
                <i className="ri-arrow-up-down-line text-muted-foreground text-[10px]" />
              </div>
            </th>
            <th className="py-2.5 px-4">
              <div className="inline-flex items-center gap-1 cursor-pointer">
                <span>{$ui("Remark")}</span>
                <i className="ri-arrow-up-down-line text-muted-foreground text-[10px]" />
              </div>
            </th>
            <th className="py-2.5 px-4 w-28 text-center">
              <div className="inline-flex items-center gap-1 justify-center cursor-pointer">
                <span>{$ui("Status")}</span>
                <i className="ri-arrow-up-down-line text-muted-foreground text-[10px]" />
              </div>
            </th>
            <th className="py-2.5 px-4 w-24 text-right pr-6">{$ui("Action")}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {types.length === 0 ? (
            <tr>
              <td colSpan={6} className="py-12 text-center text-muted-foreground font-normal">{$ui("No mission types found")}</td>
            </tr>
          ) : (
            types.map((t, idx) => {
              const isCurrentActive = (t.status || "").toLowerCase() === "active";
              return (
                <tr
                  key={t.id}
                  className="hover:bg-accent transition-colors"
                >
                  <td className="py-3 px-4 text-center text-muted-foreground font-semibold">
                    {idx + 1}
                  </td>
                  <td className="py-3 px-4 font-mono font-medium text-foreground">
                    {t.code || $ui("MT{{value0}}", { value0: (idx + 1) })}
                  </td>
                  <td className="py-3 px-4 font-bold text-foreground">
                    {t.name}
                  </td>
                  <td className="py-3 px-4 text-foreground max-w-md">
                    {t.remark || t.description || "—"}
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold text-white shadow-2xs ${
                        isCurrentActive ? "bg-[#26b5b5]" : "bg-rose-500"
                      }`}
                    >
                      {isCurrentActive ? $ui("Active") : $ui("Disabled")}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right pr-6">
                    <MissionTypeActionMenu
                      typeItem={t}
                      isOpen={activeActionId === t.id}
                      onToggle={() => onToggleAction(t.id)}
                      onClose={onCloseAction}
                      onEdit={onEdit}
                      onToggleStatus={onToggleStatus}
                      onDelete={onDelete}
                    />
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
};


import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { MissionTypeOption } from "../../types";
import { MissionTypeActionMenu } from "./MissionTypeActionMenu";

interface MissionTypeTableProps {
  types: MissionTypeOption[];
  onEdit: (t: MissionTypeOption) => void;
  onToggleStatus: (t: MissionTypeOption) => void;
  onDelete: (id: string) => void;
}

export const MissionTypeTable: React.FC<MissionTypeTableProps> = ({
  types,
  onEdit,
  onToggleStatus,
  onDelete,
}) => {
  const $ui = useAppUiText();
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs sm:text-[13px]">
          <thead className="select-none border-b border-border bg-muted/60 font-semibold text-foreground">
            <tr>
              <th className="w-14 px-4 py-3 text-center">{$ui("No.")}</th>
              <th className="w-32 px-4 py-3">
                <div className="inline-flex items-center gap-1">
                  <span>{$ui("Code")}</span>
                  <i className="ri-arrow-up-down-line text-[10px] text-muted-foreground" aria-hidden="true" />
                </div>
              </th>
              <th className="px-4 py-3">
                <div className="inline-flex items-center gap-1">
                  <span>{$ui("Mission Type Name")}</span>
                  <i className="ri-arrow-up-down-line text-[10px] text-muted-foreground" aria-hidden="true" />
                </div>
              </th>
              <th className="px-4 py-3">
                <div className="inline-flex items-center gap-1">
                  <span>{$ui("Remark")}</span>
                  <i className="ri-arrow-up-down-line text-[10px] text-muted-foreground" aria-hidden="true" />
                </div>
              </th>
              <th className="w-32 px-4 py-3 text-center">
                <div className="inline-flex items-center justify-center gap-1">
                  <span>{$ui("Status")}</span>
                  <i className="ri-arrow-up-down-line text-[10px] text-muted-foreground" aria-hidden="true" />
                </div>
              </th>
              <th className="w-20 px-4 py-3 pr-5 text-right">{$ui("Action")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {types.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center font-normal text-muted-foreground">
                  {$ui("No mission types found")}
                </td>
              </tr>
            ) : (
              types.map((t, idx) => {
                const isCurrentActive = (t.status || "").toLowerCase() === "active";
                return (
                  <tr
                    key={t.id}
                    className="transition-colors hover:bg-accent/50"
                  >
                    <td className="px-4 py-3 text-center font-semibold tabular-nums text-muted-foreground">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs font-semibold text-foreground">
                        {t.code || $ui("MT{{value0}}", { value0: idx + 1 })}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-foreground">
                      {t.name}
                    </td>
                    <td className="max-w-md px-4 py-3 text-muted-foreground">
                      {t.remark || t.description || "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-center">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          aria-hidden="true"
                          className={`size-2 rounded-full ${
                            isCurrentActive ? "bg-emerald-500" : "bg-rose-500"
                          }`}
                        />
                        <span
                          className={`text-xs font-medium ${
                            isCurrentActive
                              ? "text-emerald-700 dark:text-emerald-400"
                              : "text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          {isCurrentActive ? $ui("Active") : $ui("Disabled")}
                        </span>
                      </span>
                    </td>
                    <td className="px-2 py-1 pr-3 text-right">
                      <MissionTypeActionMenu
                        typeItem={t}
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
    </div>
  );
};

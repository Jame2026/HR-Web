import React, { useState } from "react";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";

export interface PlaceholderRuleColumn {
  label: string;
  align?: "left" | "center";
  className?: string;
}

interface LeavePlaceholderRuleTabProps {
  canModify?: boolean;
  addLabel: string;
  onAdd: () => void;
  columns: PlaceholderRuleColumn[];
}

export const LeavePlaceholderRuleTab: React.FC<LeavePlaceholderRuleTabProps> = ({
  canModify = false,
  addLabel,
  onAdd,
  columns,
}) => {
  const $ui = useAppUiText();
  const [searchQuery, setSearchQuery] = useState("");

  return (
    <div className="space-y-4 font-sans">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
          <input
            type="text"
            placeholder={$ui("Search")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-8 py-2 bg-white border border-input rounded-xl text-xs focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 shadow-2xs transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label={$ui("Clear search")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground w-4 h-4 rounded-full flex items-center justify-center cursor-pointer text-xs"
            >
              <i className="ri-close-line" />
            </button>
          )}
        </div>

        {canModify && (
          <div className="flex items-center gap-2.5 flex-wrap">
            <Button
              type="button"
              size="sm"
              onClick={onAdd}
              className="text-xs font-semibold gap-1.5 ml-1"
            >
              <AppIcon className="ri-add-line size-4" />
              <span>{addLabel}</span>
            </Button>
          </div>
        )}
      </div>

      <div className="bg-white rounded-xl border border-border shadow-xs min-h-[220px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-muted border-b border-border text-foreground font-bold">
              <tr>
                {columns.map((column) => (
                  <th
                    key={column.label}
                    className={`py-3 px-4 whitespace-nowrap ${
                      column.align === "center" ? "text-center" : ""
                    } ${column.className ?? ""}`}
                  >
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              <tr>
                <td
                  colSpan={columns.length}
                  className="p-12 text-center text-muted-foreground text-xs"
                >
                  <div className="space-y-2">
                    <i className="ri-inbox-line text-2xl text-slate-300 block" />
                    <p className="font-semibold text-foreground">{$ui("No records found")}</p>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

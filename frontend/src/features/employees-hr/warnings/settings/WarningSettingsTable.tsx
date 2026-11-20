import { confirmAction } from '@/shared/components/ui/confirmation';
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { memo, useState, useRef, useEffect } from "react";
import type { WarningTypeSetting } from "./types";

interface WarningSettingsTableProps {
  warningTypes: WarningTypeSetting[];
  onOpenEdit: (item: WarningTypeSetting) => void;
  onToggleStatus: (id: string, currentStatus: "active" | "inactive") => void;
  onDelete: (id: string, name: string) => void;
}

export const WarningSettingsTable = memo(function WarningSettingsTable({
  warningTypes,
  onOpenEdit,
  onToggleStatus,
  onDelete,
}: WarningSettingsTableProps) {
  const $ui = useAppUiText();
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs border-collapse">
        <thead>
          <tr className="border-b border-border text-[11px] font-bold text-muted-foreground">
            <th className="py-3 px-3 w-14 text-left">{$ui("No.")}</th>
            <th className="py-3 px-3 min-w-[140px]">{$ui("Warning Type Name")}</th>
            <th className="py-3 px-3 min-w-[150px]">{$ui("Alert Day After Warning(day)")}</th>
            <th className="py-3 px-3 min-w-[160px]">{$ui("Stop Alert After Alert Day(day)")}</th>
            <th className="py-3 px-3">{$ui("Remark")}</th>
            <th className="py-3 px-3 w-28">{$ui("Status")}</th>
            <th className="py-3 px-3 w-20 text-right"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {warningTypes.length === 0 ? (
            <tr>
              <td colSpan={7} className="py-12 text-center text-muted-foreground">{$ui("No warning types found")}</td>
            </tr>
          ) : (
            warningTypes.map((item, idx) => {
              const isMenuOpen = openMenuId === item.id;
              const isActive = item.status === "active";

              return (
                <tr
                  key={item.id}
                  className="hover:bg-accent transition-colors group"
                >
                  <td className="py-3.5 px-3 font-semibold text-muted-foreground">
                    {idx + 1}
                  </td>
                  <td className="py-3.5 px-3 font-medium text-foreground">
                    {item.name}
                  </td>
                  <td className="py-3.5 px-3 text-foreground">
                    {item.alert_days_after}
                  </td>
                  <td className="py-3.5 px-3 text-foreground">
                    {item.stop_alert_days}
                  </td>
                  <td className="py-3.5 px-3 text-muted-foreground max-w-sm truncate" title={item.remark || ""}>
                    {item.remark || ""}
                  </td>
                  <td className="py-3.5 px-3">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded text-[11px] font-medium ${
                        isActive
                          ? "bg-[#10b981] text-white"
                          : "bg-slate-200 text-foreground dark:bg-slate-700 dark:text-slate-300"
                      }`}
                    >
                      {isActive ? $ui("Active") : $ui("Inactive")}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right relative">
                    <div className="relative inline-block text-left" ref={isMenuOpen ? menuRef : null}>
                      <button
                        type="button"
                        onClick={() => setOpenMenuId(isMenuOpen ? null : item.id)}
                        className="flex items-center justify-between w-14 h-7 px-2 border border-sky-400 text-sky-600 dark:text-sky-400 bg-white hover:bg-sky-50 dark:hover:bg-slate-700 rounded transition-colors text-xs font-medium cursor-pointer shadow-2xs"
                      >
                        <i className="ri-settings-3-line text-xs" />
                        <i className="ri-arrow-down-s-line text-[10px]" />
                      </button>

                      {isMenuOpen && (
                        <div className="absolute right-0 top-8 w-36 rounded-lg bg-white border border-border shadow-xl py-1 z-50 text-xs text-left animate-in fade-in zoom-in-95">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              onOpenEdit(item);
                            }}
                            className="w-full text-left px-3 py-1.5 hover:bg-accent flex items-center gap-2 cursor-pointer text-foreground"
                          >
                            <i className="ri-edit-line text-muted-foreground" />
                            <span>{$ui("Edit")}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              onToggleStatus(item.id, item.status);
                            }}
                            className="w-full text-left px-3 py-1.5 hover:bg-accent flex items-center gap-2 cursor-pointer text-foreground"
                          >
                            <i className={isActive ? "ri-toggle-line text-emerald-500" : "ri-toggle-fill text-muted-foreground"} />
                            <span>{isActive ? $ui("Set Inactive") : $ui("Set Active")}</span>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              setOpenMenuId(null);
                              if (await confirmAction(appUiText("Delete warning type \"{{value0}}\"?", { value0: (item.name) }))) {
                                onDelete(item.id, item.name);
                              }
                            }}
                            className="w-full text-left px-3 py-1.5 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 flex items-center gap-2 cursor-pointer border-t border-border"
                          >
                            <i className="ri-delete-bin-line" />
                            <span>{$ui("Delete")}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
});

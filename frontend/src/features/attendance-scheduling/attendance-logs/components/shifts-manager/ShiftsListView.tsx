import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useMemo, memo } from "react";
import type { ManagedShift } from "./types";

interface ShiftsListViewProps {
  shifts: ManagedShift[];
  onCreateNew: () => void;
  onEdit: (shift: ManagedShift) => void;
  onDelete: (id: string) => void;
  onDuplicate: (shift: ManagedShift) => void;
  onNavigateToScheduleTemplates?: () => void;
  onNavigateToLateEarly?: () => void;
}

export const ShiftsListView = memo(function ShiftsListView({
  shifts,
  onCreateNew,
  onEdit,
  onDelete,
  onDuplicate,
  onNavigateToScheduleTemplates,
  onNavigateToLateEarly,
}: ShiftsListViewProps) {
  const $ui = useAppUiText();
  const [search, setSearch] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [actionMenuId, setActionMenuId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (!search.trim()) return shifts;
    const q = search.toLowerCase();
    return shifts.filter(
      (s) =>
        s.code.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.time_display.toLowerCase().includes(q)
    );
  }, [shifts, search]);

  return (
    <div className="space-y-4">
      {/* Top Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">{$ui("Shifts")}</h2>
          <p className="text-xs text-muted-foreground mt-0.5">{$ui("Configure working hours, shift codes, and break allowances.")}</p>
        </div>

        {/* Top Right Action: Shifts Dropdown Button */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((p) => !p)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary hover:bg-primary text-primary-foreground text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer"
          >
            <span>{$ui("Shifts")}</span>
            <i className={`ri-arrow-down-s-line text-sm transition-transform ${menuOpen ? "rotate-180" : ""}`} />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-full mt-1.5 w-52 bg-white border border-border rounded-2xl shadow-xl py-1.5 z-40 text-xs animate-in fade-in-50 zoom-in-95">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onCreateNew();
                }}
                className="w-full text-left px-4 py-2.5 hover:bg-accent text-foreground flex items-center gap-2.5 font-bold cursor-pointer"
              >
                <i className="ri-add-circle-line text-emerald-600 text-base" />
                <span>{$ui("Create New Shift")}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Card Table Container */}
      <div className="bg-white rounded-2xl border border-border shadow-2xs overflow-hidden">
        {/* Search Bar */}
        <div className="p-4 sm:p-5 border-b border-border flex items-center justify-between gap-4">
          <div className="flex items-center w-full sm:max-w-md">
            <input
              type="text"
              placeholder={$ui("Search...")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full px-3.5 py-2 text-xs bg-muted border border-border rounded-l-xl focus:bg-white focus:outline-none focus:border-primary text-foreground"
            />
            <button
              type="button"
              className="px-3.5 py-2 bg-primary hover:bg-primary text-primary-foreground rounded-r-xl cursor-pointer flex items-center justify-center"
            >
              <i className="ri-search-line text-sm" />
            </button>
          </div>

          <span className="text-xs text-muted-foreground font-semibold hidden sm:inline">
            {filtered.length} {filtered.length === 1 ? $ui("shift") : $ui("shifts")}
          </span>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-muted text-muted-foreground font-bold border-b border-border">
                <th className="py-3 px-4 w-12 text-center">{$ui("No.")}</th>
                <th className="py-3 px-4 min-w-[120px]">{$ui("Shift Code")}</th>
                <th className="py-3 px-4 min-w-[280px]">{$ui("Shift Name")}</th>
                <th className="py-3 px-4 min-w-[200px]">{$ui("Time")}</th>
                <th className="py-3 px-4 min-w-[220px]">{$ui("Late & Grace Policy")}</th>
                <th className="py-3 px-4 text-center w-24">{$ui("Color")}</th>
                <th className="py-3 px-4 min-w-[130px]">{$ui("Total Hours")}</th>
                <th className="py-3 px-4 text-center w-16">{$ui("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-muted-foreground">
                    <i className="ri-calendar-event-line text-3xl mb-2 block" />
                    <span>{$ui("No shifts found")}</span>
                  </td>
                </tr>
              ) : (
                filtered.map((s, idx) => (
                  <tr
                    key={s.id}
                    className="hover:bg-accent transition-colors"
                  >
                    <td className="py-4 px-4 text-center font-bold text-muted-foreground">
                      {idx + 1}
                    </td>

                    <td className="py-4 px-4 font-mono font-bold text-foreground">
                      {s.code}
                    </td>

                    <td className="py-4 px-4 font-semibold text-foreground">
                      {s.name}
                    </td>

                    <td className="py-4 px-4">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs text-foreground">
                          {s.time_display}
                        </span>
                        {s.is_overnight && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200/60">{$ui("Overnight")}</span>
                        )}
                      </div>
                    </td>

                    <td className="py-4 px-4">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60">
                          <i className="ri-time-line text-[10px]" />{$ui("Late:")}{s.late_grace_minutes ?? 15}m
                          <span className="text-[9px] font-normal opacity-75">
                            ({s.late_count_mode === "after_grace" ? $ui("after grace") : $ui("from start")})
                          </span>
                        </span>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                          (s.early_leave_grace_minutes ?? 0) === 0
                            ? "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200/60 dark:border-rose-800/60"
                            : "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-200/60 dark:border-indigo-800/60"
                        }`}>{$ui("Early:")}{(s.early_leave_grace_minutes ?? 0) === 0 ? $ui("Strict (No grace)") : $ui("{{value0}}m", { value0: (s.early_leave_grace_minutes) })}
                        </span>
                        {s.deduct_late_from_hours && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200/60">{$ui("Deduct Late")}</span>
                        )}
                        {s.deduct_early_from_hours && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200/60">{$ui("Deduct Early")}</span>
                        )}
                      </div>
                    </td>

                    <td className="py-4 px-4 text-center">
                      <span
                        className="inline-block w-8 h-4 rounded shadow-2xs"
                        style={{ backgroundColor: s.color || "#253C7D" }}
                        title={s.color}
                      />
                    </td>

                    <td className="py-4 px-4 font-bold text-foreground">
                      {s.total_work_hours}{$ui("Hours")}</td>

                    <td className="py-4 px-4 text-center relative">
                      <div className="inline-block relative">
                        <button
                          type="button"
                          onClick={() =>
                            setActionMenuId(actionMenuId === s.id ? null : s.id)
                          }
                          className="w-7 h-7 bg-white border border-border rounded-lg text-muted-foreground hover:text-primary dark:hover:text-sky-400 hover:border-primary flex items-center justify-center cursor-pointer shadow-2xs transition-colors"
                          title={$ui("Actions")}
                        >
                          <i className="ri-settings-4-line text-sm" />
                        </button>

                        {actionMenuId === s.id && (
                          <div className="absolute right-0 top-full mt-1 w-32 bg-white border border-border rounded-xl shadow-xl py-1 z-30 text-xs">
                            <button
                              type="button"
                              onClick={() => {
                                setActionMenuId(null);
                                onEdit(s);
                              }}
                              className="w-full text-left px-3 py-1.5 hover:bg-accent text-foreground flex items-center gap-2 cursor-pointer font-medium"
                            >
                              <i className="ri-edit-line text-blue-600" />
                              <span>{$ui("Edit")}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setActionMenuId(null);
                                onDuplicate(s);
                              }}
                              className="w-full text-left px-3 py-1.5 hover:bg-accent text-foreground flex items-center gap-2 cursor-pointer font-medium"
                            >
                              <i className="ri-file-copy-line text-indigo-600" />
                              <span>{$ui("Duplicate")}</span>
                            </button>
                            <div className="my-1 border-t border-border" />
                            <button
                              type="button"
                              onClick={() => {
                                setActionMenuId(null);
                                onDelete(s.id);
                              }}
                              className="w-full text-left px-3 py-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 flex items-center gap-2 cursor-pointer font-medium"
                            >
                              <i className="ri-delete-bin-line" />
                              <span>{$ui("Delete")}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
});

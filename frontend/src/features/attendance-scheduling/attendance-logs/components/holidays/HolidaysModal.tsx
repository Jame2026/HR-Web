import { confirmAction } from '@/shared/components/ui/confirmation';
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { memo, useState, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import type { Holiday } from "@/features/leave-holidays";
import { toast } from "@/components/Toast";
import { HolidaysModalControls } from "./HolidaysModalControls";
import { AddHolidayForm } from "./AddHolidayForm";
import { HolidayCardItem } from "./HolidayCardItem";

interface HolidaysModalProps {
  isOpen: boolean;
  onClose: () => void;
  year: number;
  setYear: (year: number) => void;
  holidays: Holiday[];
  loading: boolean;
  syncing: boolean;
  onSync: (year: number) => Promise<{ success: boolean; count: number; error?: string }>;
  onAddHoliday: (holiday: Omit<Holiday, "id" | "created_at">) => Promise<{ success: boolean; error?: string }>;
  onDeleteHoliday: (idOrDate: string, year: number) => Promise<{ success: boolean; error?: string }>;
  canManage: boolean;
}

export const HolidaysModal = memo(function HolidaysModal({
  isOpen,
  onClose,
  year,
  setYear,
  holidays,
  loading,
  syncing,
  onSync,
  onAddHoliday,
  onDeleteHoliday,
  canManage,
}: HolidaysModalProps) {
  const $ui = useAppUiText();
  const [search, setSearch] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);

  const filteredHolidays = useMemo(() => {
    if (!search.trim()) return holidays;
    const q = search.toLowerCase();
    return holidays.filter(
      (h) =>
        h.name.toLowerCase().includes(q) ||
        h.local_name?.toLowerCase().includes(q) ||
        h.date.includes(q)
    );
  }, [holidays, search]);

  const handleSync = useCallback(async () => {
    try {
      const res = await onSync(year);
      if (res.success) {
        toast(appUiText("Holidays Synced"), appUiText("Successfully loaded {{value0}} Cambodia Labor Law holidays for {{value1}}", { value0: (res.count), value1: (year) }), "success");
      } else {
        toast(appUiText("Sync Warning"), res.error || appUiText("Could not sync from remote API, fallback loaded"), "warning");
      }
    } catch (err: any) {
      toast(appUiText("Sync Error"), err?.message || appUiText("Error syncing holidays"), "error");
    }
  }, [onSync, year]);

  const handleDelete = useCallback(async (h: Holiday) => {
    if (!await confirmAction(appUiText("Are you sure you want to remove holiday: \"{{value0}}\"?", { value0: (h.name) }))) return;
    const res = await onDeleteHoliday(h.id || h.date, year);
    if (res.success) {
      toast(appUiText("Deleted"), appUiText("Removed holiday: {{value0}}", { value0: (h.name) }), "info");
    } else {
      toast(appUiText("Error"), res.error || appUiText("Could not delete holiday"), "error");
    }
  }, [onDeleteHoliday, year]);

  if (!isOpen) return null;

  const showLoading = loading && holidays.length === 0;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-2.5 sm:p-6 pb-28 sm:pb-6 bg-slate-950/60 backdrop-blur-xs overflow-y-auto no-scrollbar"
    >
      <button type="button" aria-label={$ui("Close holidays")} onClick={onClose} className="fixed inset-0 cursor-default" />
      <div
        className="relative bg-white rounded-2xl sm:rounded-3xl w-full max-w-2xl shadow-2xl border border-border overflow-hidden flex flex-col max-h-[72vh] sm:max-h-[85vh] animate-in zoom-in-95 duration-150 my-auto"
      >
        {/* Header */}
        <div className="px-3.5 sm:px-6 py-3 sm:py-4 border-b border-border bg-gradient-to-r from-purple-50/50 via-white to-blue-50/30 dark:from-slate-900 dark:via-slate-900 dark:to-purple-950/20 flex items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-br from-primary to-indigo-700 text-white flex items-center justify-center font-bold text-sm sm:text-lg shadow-2xs shrink-0">
              <i className="ri-calendar-event-fill" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="text-xs sm:text-base font-extrabold text-foreground truncate">{$ui("Cambodia Public Holidays")}</h3>
                <span className="px-1.5 py-0.2 rounded-full text-[9px] sm:text-[10px] font-extrabold bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 shrink-0">{$ui("Labor Law Prakas")}</span>
              </div>
              <p className="text-[10px] sm:text-xs text-muted-foreground mt-0.2 truncate">{$ui("Official paid public holidays under Cambodia Labor Law")}</p>
            </div>
          </div>

          <button
            type="button"
            aria-label={$ui("Close holidays")}
            onClick={onClose}
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl text-muted-foreground hover:text-foreground dark:hover:text-slate-200 hover:bg-accent flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <i className="ri-close-line text-base sm:text-lg" />
          </button>
        </div>

        <HolidaysModalControls
          year={year}
          setYear={setYear}
          canManage={canManage}
          syncing={syncing}
          showAddForm={showAddForm}
          onSync={handleSync}
          onToggleAddForm={() => setShowAddForm((p) => !p)}
        />

        {showAddForm && (
          <AddHolidayForm
            year={year}
            onAddHoliday={onAddHoliday}
            onClose={() => setShowAddForm(false)}
          />
        )}

        {/* Search bar & count (Responsive stack on mobile) */}
        <div className="px-3.5 sm:px-5 py-2 bg-white border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-3 text-xs">
          <div className="relative w-full sm:max-w-xs">
            <i className="ri-search-line absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
            <input
              type="text"
              placeholder={$ui("Search holiday...")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-7 pr-3 py-1 bg-muted border border-border rounded-lg text-xs font-medium text-foreground focus:outline-none focus:border-primary"
            />
          </div>

          <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] text-muted-foreground font-semibold justify-between sm:justify-end">
            <span>{filteredHolidays.length}{" "}{$ui("Holidays")}</span>
            <span className="text-gray-300 dark:text-foreground">·</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-bold">{$ui("Paid Off")}</span>
            <span className="text-gray-300 dark:text-foreground">·</span>
            <span className="text-purple-600 dark:text-purple-400 font-bold">{$ui("2.0x OT Rate")}</span>
          </div>
        </div>

        {/* Holidays List */}
        <div className="overflow-y-auto p-4 sm:p-5 space-y-2.5 flex-1">
          {showLoading && (
            <div className="py-12 text-center text-muted-foreground text-xs flex flex-col items-center gap-2">
              <div className="w-6 h-6 border-2 border-purple-600 border-t-transparent rounded-full animate-spin" />
              <span>{$ui("Loading Cambodia holidays...")}</span>
            </div>
          )}
          {!showLoading && filteredHolidays.length === 0 && (
            <div className="py-12 text-center text-muted-foreground text-xs">
              <i className="ri-calendar-close-line text-3xl text-gray-300 dark:text-foreground block mb-2" />{$ui("No holidays found for")}{year}
            </div>
          )}
          {!showLoading && filteredHolidays.length > 0 && (
            filteredHolidays.map((h) => (
              <HolidayCardItem
                key={h.id || h.date}
                holiday={h}
                canManage={canManage}
                onDelete={handleDelete}
              />
            ))
          )}
        </div>

        {/* Footer Notice */}
        <div className="px-6 py-3 border-t border-border bg-muted text-[11px] text-muted-foreground flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span className="flex items-center gap-1.5">
            <i className="ri-scales-3-line text-purple-600 text-sm shrink-0" />
            <span>{$ui("Cambodia Labor Law Art. 139: Working on public holidays grants 200% wage.")}</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-muted hover:bg-gray-300 dark:hover:bg-slate-600 rounded-xl text-xs font-bold text-foreground transition-colors cursor-pointer self-end"
          >{$ui("Close")}</button>
        </div>
      </div>
    </div>,
    document.body
  );
});

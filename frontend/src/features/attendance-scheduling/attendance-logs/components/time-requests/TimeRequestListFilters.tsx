import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Button } from "@/shared/components/ui/button";
import { formatYMDToDMY } from "../../hooks/attendanceDateRangeUtils";
import {
  TIME_REQUEST_DATE_PRESETS,
  getTimeRequestDateRange,
  type TimeRequestDatePreset,
  type TimeRequestListFilterValue,
  type TimeRequestStatus,
} from "./timeRequestFilters";

interface Props {
  value: TimeRequestListFilterValue;
  onChange: (value: TimeRequestListFilterValue) => void;
  statusOptions: { value: TimeRequestStatus; label: string }[];
}

const chipClassName =
  "flex h-9 shrink-0 items-center justify-between gap-2 rounded-full border px-3 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:h-10 md:min-w-[140px] md:rounded-lg md:text-[13px]";
const chipActiveClassName = "border-primary bg-primary text-primary-foreground";
const chipInactiveClassName = "border-input bg-card text-foreground hover:bg-accent hover:text-accent-foreground";
const panelClass =
  "absolute right-0 top-full z-50 mt-1.5 overflow-y-auto rounded-xl border border-border bg-card shadow-xl text-xs text-foreground animate-in fade-in zoom-in-95 duration-100";

/**
 * Edit date/status drafts, apply confirmed choices, and manage popover dismissal.
 */
export function TimeRequestListFilters({ value, onChange, statusOptions }: Readonly<Props>) {
  const $ui = useAppUiText();
  const [open, setOpen] = useState<"date" | "status" | null>(null);
  const [draftPreset, setDraftPreset] = useState<TimeRequestDatePreset>("all");
  const [draftStart, setDraftStart] = useState("");
  const [draftEnd, setDraftEnd] = useState("");
  const [dateError, setDateError] = useState("");
  const [draftStatuses, setDraftStatuses] = useState<TimeRequestStatus[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDialogElement>(null);

  const allStatusesSelected = statusOptions.every((option) => draftStatuses.includes(option.value));

  /**
   * Label the date trigger from the applied range or preset.
   */
  const dateLabel = useMemo(() => {
    if (value.dateRange) {
      return `${formatYMDToDMY(value.dateRange.start)} - ${formatYMDToDMY(value.dateRange.end)}`;
    }
    const foundPreset = TIME_REQUEST_DATE_PRESETS.find((preset) => preset.id === value.datePreset);
    return foundPreset?.label || "All Date";
  }, [value.dateRange, value.datePreset]);

  /**
   * Summarize applied statuses, using Status when unrestricted.
   */
  const statusLabel = useMemo(() => {
    if (!value.statuses || value.statuses.length === 0) return "Status";
    if (value.statuses.length === 1) {
      const single = statusOptions.find((option) => option.value === value.statuses![0]);
      return single?.label || "Status";
    }
    return `Status (${value.statuses.length})`;
  }, [value.statuses, statusOptions]);

  const isDateActive = value.datePreset !== "all" || value.dateRange !== null;
  const isStatusActive = value.statuses !== null && value.statuses.length > 0;

  /**
   * Position the open panel within the viewport and update it on resize.
   */
  useLayoutEffect(() => {
    if (!open) return;
    /**
     * Keep the filter panel within viewport bounds and available height.
     */
    const positionPanel = () => {
      const panel = panelRef.current;
      if (!panel) return;
      panel.style.transform = "";
      const bounds = panel.getBoundingClientRect();
      const offset = Math.max(12 - bounds.left, Math.min(0, window.innerWidth - 12 - bounds.right));
      panel.style.transform = `translateX(${offset}px)`;
      panel.style.maxHeight = `${Math.max(160, window.innerHeight - bounds.top - 12)}px`;
    };
    positionPanel();
    window.addEventListener("resize", positionPanel);
    return () => window.removeEventListener("resize", positionPanel);
  }, [open]);

  /**
   * Attach dismissal listeners only while a filter editor is open.
   */
  useEffect(() => {
    if (!open) return;
    /**
     * Close the filter editor on outside clicks without applying drafts.
     */
    const onOutsideClick = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(null);
    };
    /**
     * Close the filter editor on Escape without applying drafts.
     */
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(null);
    };
    document.addEventListener("mousedown", onOutsideClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onOutsideClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  /**
   * Toggle the editor and copy applied filters into its drafts when opening.
   */
  const toggleMenu = (menu: NonNullable<typeof open>) => {
    if (open === menu) {
      setOpen(null);
      return;
    }
    setDraftPreset(value.datePreset);
    setDraftStart(value.dateRange?.start || "");
    setDraftEnd(value.dateRange?.end || "");
    setDateError("");
    setDraftStatuses(value.statuses ?? statusOptions.map((option) => option.value));
    setOpen(menu);
  };

  /**
   * Validate and apply the date range, keeping invalid drafts open with feedback.
   */
  const applyDate = () => {
    try {
      const dateRange = getTimeRequestDateRange(draftPreset, undefined, draftStart, draftEnd);
      onChange({ ...value, datePreset: draftPreset, dateRange });
      setOpen(null);
    } catch (error) {
      setDateError(error instanceof Error ? error.message : "Choose a valid date range.");
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2" ref={containerRef}>
      <div className="relative">
        <button
          type="button"
          title={$ui("Filter by adjustment date")}
          aria-haspopup="dialog"
          aria-expanded={open === "date"}
          onClick={() => toggleMenu("date")}
          className={`${chipClassName} ${open === "date" || isDateActive ? chipActiveClassName : chipInactiveClassName}`}
        >
          <AppIcon className="ri-calendar-line size-4" />
          <span className="tabular-nums text-xs md:text-[13px]">{$ui(dateLabel)}</span>
          <AppIcon className={`ri-arrow-down-s-line size-4 transition-transform duration-150 ${open === "date" ? "rotate-180" : ""}`} />
        </button>

        {open === "date" && (
          <dialog
            open
            ref={panelRef}
            aria-label={$ui("Filter adjustment dates")}
            className={`${panelClass} m-0 w-64 max-w-[calc(100vw-3rem)] space-y-1 p-2`}
          >
            {TIME_REQUEST_DATE_PRESETS.map((preset) => (
              <button
                type="button"
                key={preset.id}
                aria-pressed={draftPreset === preset.id}
                onClick={() => {
                  setDraftPreset(preset.id);
                  setDateError("");
                }}
                className={`block w-full rounded-md px-3 py-1.5 text-left cursor-pointer transition-colors ${
                  draftPreset === preset.id ? "bg-primary text-primary-foreground font-medium" : "hover:bg-accent"
                }`}
              >
                {$ui(preset.label)}
              </button>
            ))}
            {draftPreset === "custom" && (
              <div className="space-y-2 px-1 py-2">
                <label className="block">
                  <span>{$ui("Start date")}</span>
                  <input
                    type="date"
                    value={draftStart}
                    onChange={(event) => setDraftStart(event.target.value)}
                    className="mt-1 w-full rounded-md border border-input bg-card p-2"
                  />
                </label>
                <label className="block">
                  <span>{$ui("End date")}</span>
                  <input
                    type="date"
                    value={draftEnd}
                    min={draftStart || undefined}
                    onChange={(event) => setDraftEnd(event.target.value)}
                    className="mt-1 w-full rounded-md border border-input bg-card p-2"
                  />
                </label>
              </div>
            )}
            {dateError && <p role="alert" className="p-1 text-destructive">{$ui(dateError)}</p>}
            <div className="flex gap-2 border-t border-border pt-2">
              <Button type="button" size="sm" onClick={applyDate}>{$ui("Apply")}</Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setOpen(null)}>{$ui("Cancel")}</Button>
            </div>
          </dialog>
        )}
      </div>

      <div className="relative">
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open === "status"}
          onClick={() => toggleMenu("status")}
          className={`${chipClassName} ${open === "status" || isStatusActive ? chipActiveClassName : chipInactiveClassName}`}
        >
          <AppIcon className="ri-filter-3-line size-4" />
          <span>{$ui(statusLabel)}</span>
          <AppIcon className={`ri-arrow-down-s-line size-4 transition-transform duration-150 ${open === "status" ? "rotate-180" : ""}`} />
        </button>

        {open === "status" && (
          <dialog
            open
            ref={panelRef}
            aria-label={$ui("Filter request statuses")}
            className={`${panelClass} m-0 w-44 space-y-2 p-3`}
          >
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={allStatusesSelected}
                onChange={() =>
                  setDraftStatuses(allStatusesSelected ? [] : statusOptions.map((option) => option.value))
                }
                className="size-3.5 cursor-pointer rounded border-input text-primary focus:ring-primary"
              />
              <span className="font-semibold text-foreground">{$ui("All")}</span>
            </label>
            {statusOptions.map((option) => (
              <label key={option.value} className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={draftStatuses.includes(option.value)}
                  onChange={(event) =>
                    setDraftStatuses((previous) =>
                      event.target.checked
                        ? [...previous, option.value]
                        : previous.filter((status) => status !== option.value)
                    )
                  }
                  className="size-3.5 cursor-pointer rounded border-input text-primary focus:ring-primary"
                />
                <span className="text-foreground">{$ui(option.label)}</span>
              </label>
            ))}
            <div className="flex gap-2 border-t border-border pt-2">
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  onChange({ ...value, statuses: allStatusesSelected ? null : draftStatuses });
                  setOpen(null);
                }}
              >
                {$ui("Apply")}
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setOpen(null)}>{$ui("Cancel")}</Button>
            </div>
          </dialog>
        )}
      </div>
    </div>
  );
}

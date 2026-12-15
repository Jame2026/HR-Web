import { useEffect, useRef, useState } from "react";
import { todayYMD } from "@/lib/date";
import { getBrowsePresetRange, type BrowseDatePreset } from "./timeRequestBrowseDates";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";
import { useUiText } from "@/hooks/useUiText";

interface Props {
  startDate: string; endDate: string; label: string;
  onApply: (start: string, end: string) => void;
}

/** Date range picker with presets for the Browse attendance log dialog. */
export function TimeRequestBrowseDateRange({ startDate, endDate, label, onApply }: Readonly<Props>) {
  const $ui = useUiText();
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState(startDate);
  const [end, setEnd] = useState(endDate);
  const [preset, setPreset] = useState<BrowseDatePreset>("custom_range");
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [showCustomDates, setShowCustomDates] = useState(false);
  const presets: { id: BrowseDatePreset; label: string }[] = [
    { id: "today", label: "Today" }, { id: "last_week", label: "Last week" },
    { id: "this_week", label: "This week" }, { id: "last_month", label: "Last month" },
    { id: "this_month", label: "This month" }, { id: "custom_range", label: "Custom" },
  ];
  const containerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", closeOutside);
    return () => document.removeEventListener("mousedown", closeOutside);
  }, [open]);
  return (
    <div ref={containerRef}>
      <button type="button" aria-expanded={open} onClick={() => {
        setStart(startDate); setEnd(endDate); setPreset("custom_range"); setPresetsOpen(false); setShowCustomDates(false); setOpen(!open);
      }} className="flex items-center gap-1.5 px-3 py-1.5 text-[#579dc6] font-medium hover:bg-sky-50 cursor-pointer" title={$ui("Custom Date Range")}>
        <i className="ri-calendar-line text-[#0077b6]" />
        <span>{label}</span>
        <i className="ri-arrow-down-s-line" />
      </button>
      {open && (
        <div role="dialog" aria-label={$ui("Date Range")} className="absolute right-6 top-0 z-50 w-[min(560px,calc(100vw-5rem))] lg:right-36 max-sm:fixed max-sm:inset-x-6 max-sm:top-1/2 max-sm:w-auto max-sm:-translate-y-1/2 rounded-sm border border-[#e7e7e7] bg-white text-sm text-[#555] shadow-xl" onKeyDown={(event) => {
          if (event.key === "Escape") { event.stopPropagation(); setOpen(false); }
        }}>
          <h4 className="mx-5 border-b border-[#ededed] py-4 font-bold uppercase text-[#579dc6]">{$ui("Date Range")}</h4>
          <div className="grid grid-cols-[100px_minmax(0,1fr)] items-center gap-x-5 gap-y-4 px-5 py-5 sm:grid-cols-[130px_minmax(0,1fr)]">
            <span>{$ui("Period Frequency")}</span>
            <div className="relative">
              <button type="button" aria-expanded={presetsOpen} onClick={() => setPresetsOpen(!presetsOpen)} className="flex w-full items-center justify-center gap-1 rounded-sm bg-[#3498db] px-3 py-2 text-white hover:bg-[#2988c9]">
                {$ui(presets.find((item) => item.id === preset)?.label || "Custom")}
                <i className="ri-arrow-down-s-fill" aria-hidden="true" />
              </button>
              {presetsOpen && (
                <div className="absolute left-0 top-full z-10 mt-3 w-52 rounded-sm border border-[#ededed] bg-white py-1 shadow-lg before:absolute before:-top-2 before:left-3 before:h-3.5 before:w-3.5 before:rotate-45 before:border-l before:border-t before:border-[#ededed] before:bg-white">
                  {presets.map((item) => (
                    <button type="button" key={item.id} onClick={() => {
                      setPreset(item.id); setPresetsOpen(false);
                      setShowCustomDates(item.id === "custom_range");
                      const range = getBrowsePresetRange(item.id, todayYMD());
                      if (range) { setStart(range.start); setEnd(range.end); }
                    }} className="relative block w-full px-5 py-2.5 text-left hover:bg-sky-50 focus-visible:bg-sky-50">
                      {$ui(item.label)}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {showCustomDates && <>
            <label htmlFor="browse-range-from" className="text-right">{$ui("From Date")}</label>
            <DatePickerDMY id="browse-range-from" ariaLabel="From Date" value={start} max={end || undefined} onChange={(value) => { setStart(value); setPreset("custom_range"); }} className="w-full min-w-0 rounded-sm border border-[#ccc] bg-white pl-3 pr-9 py-2 focus:border-[#3498db] focus:outline-none" />
            <label htmlFor="browse-range-to" className="text-right">{$ui("To Date")}</label>
            <DatePickerDMY id="browse-range-to" ariaLabel="To Date" value={end} min={start || undefined} onChange={(value) => { setEnd(value); setPreset("custom_range"); }} className="w-full min-w-0 rounded-sm border border-[#ccc] bg-white pl-3 pr-9 py-2 focus:border-[#3498db] focus:outline-none" />
            </>}
          </div>
          <div className="flex justify-end gap-2 border-t border-[#ededed] px-5 py-4">
            <button type="button" disabled={!start || !end || start > end} onClick={() => { onApply(start, end); setOpen(false); }} className="flex items-center gap-2 rounded-sm bg-[#3498db] px-4 py-2 text-white hover:bg-[#2988c9] disabled:opacity-50">
              <i className="ri-checkbox-circle-line" aria-hidden="true" />{$ui("Done")}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-sm border border-[#ccc] px-3 py-2 hover:bg-gray-50">
              <i className="ri-close-line" aria-hidden="true" />{$ui("Discard")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

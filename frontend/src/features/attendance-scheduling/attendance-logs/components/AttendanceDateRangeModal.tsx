import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useRef, useEffect } from "react";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";
import { computeDateRangeBounds } from "../hooks/attendanceDateRangeUtils";
import type { DatePreset } from "../types";

interface AttendanceDateRangeModalProps {
  isOpen: boolean;
  onClose: () => void;
  preset: DatePreset;
  fromDate: string;
  toDate: string;
  todayYMD: string;
  onApply: (preset: DatePreset, from: string, to: string) => void;
  /** Which edge of the trigger the popover hangs from. */
  align?: "left" | "right";
}

const PRESET_OPTIONS: { id: DatePreset; label: string }[] = [
  { id: "all", label: "All time" },
  { id: "today", label: "Today" },
  { id: "last_week", label: "Last week" },
  { id: "this_week", label: "This week" },
  { id: "last_month", label: "Last month" },
  { id: "this_month", label: "This month" },
  { id: "custom_range", label: "Custom" },
];

export function AttendanceDateRangeModal({
  isOpen,
  onClose,
  preset,
  fromDate,
  toDate,
  todayYMD,
  onApply,
  align = "left",
}: AttendanceDateRangeModalProps) {
  const $ui = useAppUiText();
  const [selectedPreset, setSelectedPreset] = useState<DatePreset>(preset);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [customFrom, setCustomFrom] = useState(fromDate || todayYMD);
  const [customTo, setCustomTo] = useState(toDate || todayYMD);
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      setSelectedPreset(preset);
      setCustomFrom(fromDate || todayYMD);
      setCustomTo(toDate || todayYMD);
      setIsDropdownOpen(false);
    }
  }, [isOpen, preset, fromDate, toDate, todayYMD]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (modalRef.current && !modalRef.current.contains(event.target as Node)) {
        onClose();
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const currentLabel =
    PRESET_OPTIONS.find((opt) => opt.id === selectedPreset)?.label || "Custom";

  const selectPreset = (nextPreset: DatePreset) => {
    setSelectedPreset(nextPreset);
    setIsDropdownOpen(false);
    if (nextPreset === "custom_range") return;
    const bounds = computeDateRangeBounds(nextPreset, todayYMD, undefined, customFrom, customTo);
    if (bounds) {
      setCustomFrom(bounds.start);
      setCustomTo(bounds.end);
    }
  };

  const handleDone = () => {
    if (selectedPreset === "all") {
      onApply("all", "", "");
    } else {
      let from = customFrom;
      let to = customTo;
      if (from && to && from > to) [from, to] = [to, from];
      onApply(selectedPreset, from, to);
    }
    onClose();
  };

  return (
    <div
      ref={modalRef}
      className={`absolute top-full z-50 mt-2 w-[340px] rounded-xl border border-border bg-card p-4 shadow-2xl transition-all animate-in fade-in zoom-in-95 duration-150 sm:w-[380px] ${
        align === "right" ? "right-0" : "left-0"
      }`}
    >
      {/* Header */}
      <div className="pb-2.5 border-b border-border">
        <h4 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{$ui("Date Range")}</h4>
      </div>

      {/* Body: Period Frequency Selector */}
      <div className="py-3.5 space-y-3">
        <div className="flex items-center justify-between gap-3 relative">
          <label className="text-xs font-semibold text-foreground">{$ui("Period Frequency")}</label>

          <div className="relative">
            <button
              type="button"
              onClick={() => setIsDropdownOpen((prev) => !prev)}
              className="flex min-w-[110px] cursor-pointer items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
            >
              <span>{$ui(currentLabel)}</span>
              <i className={`ri-arrow-down-s-fill text-xs transition-transform ${isDropdownOpen ? "rotate-180" : ""}`} />
            </button>

            {isDropdownOpen && (
              <div className="absolute right-0 top-full z-50 mt-1 w-36 rounded-lg border border-border bg-card py-1 shadow-xl animate-in fade-in duration-100">
                {PRESET_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => selectPreset(opt.id)}
                    className={`w-full text-left px-3 py-1.5 text-xs transition-colors cursor-pointer ${
                      selectedPreset === opt.id
                        ? "bg-muted font-semibold text-foreground"
                        : "text-foreground hover:bg-accent"
                    }`}
                  >
                    {$ui(opt.label)}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Custom Range Inputs */}
        {selectedPreset === "custom_range" && (
          <div className="pt-2 border-t border-border space-y-2">
            <p className="text-[11px] font-medium text-muted-foreground">{$ui("Select Custom Dates")}</p>
            <div className="grid grid-cols-2 gap-2">
                                <div>
                    <label className="text-[10px] uppercase font-bold text-muted-foreground block mb-1">{$ui("From")}</label>
                    <DatePickerDMY
                      value={customFrom}
                      onChange={setCustomFrom}
                      ariaLabel="From"
                      autoAdvance={false}
                      className="w-full pl-2.5 pr-8 py-1.5 bg-muted border border-border rounded-lg text-xs text-foreground focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] uppercase font-bold text-muted-foreground block mb-1">{$ui("To")}</label>
                    <DatePickerDMY
                      value={customTo}
                      onChange={setCustomTo}
                      ariaLabel="To"
                      autoAdvance={false}
                      className="w-full pl-2.5 pr-8 py-1.5 bg-muted border border-border rounded-lg text-xs text-foreground focus:outline-none focus:border-primary"
                    />
                  </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer Actions: Done & Discard */}
      <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={handleDone}
          className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
        >
          <i className="ri-checkbox-circle-line text-sm" />
          <span>{$ui("Done")}</span>
        </button>
        <button
          type="button"
          onClick={onClose}
          className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-input bg-card px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-accent"
        >
          <i className="ri-close-line text-sm" />
          <span>{$ui("Discard")}</span>
        </button>
      </div>
    </div>
  );
}

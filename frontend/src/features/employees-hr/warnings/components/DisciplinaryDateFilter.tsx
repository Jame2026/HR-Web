/* eslint-disable react-refresh/only-export-components */
import { memo, useCallback } from "react";
import { AttendanceDateRangePicker } from "@/features/attendance-scheduling/attendance-logs/components/AttendanceDateRangePicker";
import type { DatePreset } from "@/features/attendance-scheduling/attendance-logs/types";

export const DATE_PRESETS = [
  { id: "all", label: "All Date" },
  { id: "today", label: "Today" },
  { id: "this_week", label: "This week" },
  { id: "last_week", label: "Last week" },
  { id: "this_month", label: "This month" },
  { id: "last_month", label: "Last month" },
  { id: "this_year", label: "This year" },
  { id: "last_year", label: "Last year" },
  { id: "custom", label: "Custom range" },
];

interface DisciplinaryDateFilterProps {
  filterDateOption: string;
  setFilterDateOption: (v: string) => void;
  startDate: string;
  setStartDate: (v: string) => void;
  endDate: string;
  setEndDate: (v: string) => void;
}

const VALID_PRESETS = new Set<string>([
  "all",
  "today",
  "this_week",
  "last_week",
  "this_month",
  "last_month",
  "this_year",
  "last_year",
  "custom_range",
]);

export const DisciplinaryDateFilter = memo(function DisciplinaryDateFilter({
  filterDateOption,
  setFilterDateOption,
  startDate,
  setStartDate,
  endDate,
  setEndDate,
}: DisciplinaryDateFilterProps) {
  const mappedPreset: DatePreset =
    filterDateOption === "custom"
      ? "custom_range"
      : VALID_PRESETS.has(filterDateOption)
        ? (filterDateOption as DatePreset)
        : "this_year";

  const handleSetPreset = useCallback(
    (preset: DatePreset) => {
      setFilterDateOption(preset === "custom_range" ? "custom" : preset);
    },
    [setFilterDateOption],
  );

  return (
    <AttendanceDateRangePicker
      filterDatePreset={mappedPreset}
      setFilterDatePreset={handleSetPreset}
      singleDate={startDate}
      setSingleDate={setStartDate}
      fromDate={startDate}
      setFromDate={setStartDate}
      toDate={endDate}
      setToDate={setEndDate}
    />
  );
});

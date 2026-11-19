import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";

interface LeaveTypeInfoSectionProps {
  periodType: "daily" | "hourly";
  setPeriodType: (val: "daily" | "hourly") => void;
  code: string;
  setCode: (val: string) => void;
  name: string;
  setName: (val: string) => void;
  rate: number;
  setRate: (val: number) => void;
  allowCompensatory: boolean;
  setAllowCompensatory: (val: boolean) => void;
  isUnpaid: boolean;
  setIsUnpaid: (val: boolean) => void;
}

export const LeaveTypeInfoSection: React.FC<LeaveTypeInfoSectionProps> = ({
  periodType,
  setPeriodType,
  code,
  setCode,
  name,
  setName,
  rate,
  setRate,
  allowCompensatory,
  setAllowCompensatory,
  isUnpaid,
  setIsUnpaid,
}) => {
  const $ui = useAppUiText();
  return (
    <div className="bg-white rounded-xl border border-border p-5 sm:p-6 shadow-2xs space-y-4">
      <h2 className="text-xs font-bold text-primary uppercase tracking-wider mb-2">{$ui("Leave Type Info")}</h2>

      <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
        <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4">
          {$ui("Period Type")}<span className="text-rose-500">*</span>
        </label>
        <div className="sm:col-span-2 flex items-center gap-6">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
            <input
              type="radio"
              name="period_type"
              checked={periodType === "daily"}
              onChange={() => setPeriodType("daily")}
              className="accent-primary size-4"
            />
            <span>{$ui("Daily")}</span>
          </label>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
            <input
              type="radio"
              name="period_type"
              checked={periodType === "hourly"}
              onChange={() => setPeriodType("hourly")}
              className="accent-primary size-4"
            />
            <span>{$ui("Hourly")}</span>
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
        <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4">
          {$ui("Leave Type Code")}<span className="text-rose-500">*</span>
        </label>
        <div className="sm:col-span-2">
          <input
            type="text"
            required
            placeholder={$ui("e.g. AL, SL, CL")}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary shadow-xs font-mono uppercase"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
        <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4">
          {$ui("Leave Type Name")}<span className="text-rose-500">*</span>
        </label>
        <div className="sm:col-span-2">
          <input
            type="text"
            required
            placeholder={$ui("e.g. Annual Leave, Compensatory Leave")}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary shadow-xs"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
        <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4">
          {$ui("Rate")}<span className="text-rose-500">*</span>
        </label>
        <div className="sm:col-span-2">
          <input
            type="number"
            step="0.1"
            min="0"
            value={rate}
            onChange={(e) => setRate(parseFloat(e.target.value) || 0)}
            className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary shadow-xs"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 items-start gap-2">
        <div className="hidden sm:block" />
        <div className="sm:col-span-2 space-y-2 pt-1">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={allowCompensatory}
              onChange={(e) => setAllowCompensatory(e.target.checked)}
              className="accent-primary rounded size-4"
            />
            <span>{$ui("Allow compensatory leave")}</span>
          </label>
          <div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={isUnpaid}
                onChange={(e) => setIsUnpaid(e.target.checked)}
                className="accent-primary rounded size-4"
              />
              <span>{$ui("Unpaid Leave")}</span>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};

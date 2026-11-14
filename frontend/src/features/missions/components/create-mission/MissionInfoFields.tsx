import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useEffect, useMemo } from "react";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";
import { TimeSegmentInput } from "@/components/common/TimeSegmentInput";
import { fetchMissionTypes } from "../../services/missionService";
import type { MissionTypeOption } from "../../types";

interface MissionInfoFieldsProps {
  missionType: string;
  setMissionType: (v: string) => void;
  missionFor: "daily" | "hourly" | "half_day";
  setMissionFor: (v: "daily" | "hourly" | "half_day") => void;
  subject: string;
  setSubject: (v: string) => void;
  fromDate: string;
  setFromDate: (v: string) => void;
  toDate: string;
  setToDate: (v: string) => void;
  fromTime?: string;
  setFromTime?: (v: string) => void;
  toTime?: string;
  setToTime?: (v: string) => void;
  totalDays: number;
  setTotalDays: (v: number | ((prev: number) => number)) => void;
  detail: string;
  setDetail: (v: string) => void;
  remark: string;
  setRemark: (v: string) => void;
}

export const MissionInfoFields = memo(function MissionInfoFields({
  missionType, setMissionType, missionFor, setMissionFor, subject, setSubject,
  fromDate, setFromDate, toDate, setToDate,
  fromTime = "08:00 AM", setFromTime,
  toTime = "05:00 PM", setToTime,
  totalDays, setTotalDays,
  detail, setDetail, remark, setRemark,
}: MissionInfoFieldsProps) {
  const $ui = useAppUiText();
  const [types, setTypes] = useState<MissionTypeOption[]>([]);

  useEffect(() => {
    let active = true;
    fetchMissionTypes().then((data) => {
      if (active && data) {
        setTypes(data);
      }
    }).catch(() => {
      /* ignore */
    });
    return () => { active = false; };
  }, []);

  const activeTypes = useMemo(() => {
    return types.filter((t) => (t.status || "").toLowerCase() === "active");
  }, [types]);

  return (
    <div className="space-y-4 pt-4 border-t border-border">
      <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">{$ui("MISSION INFO")}</h3>

      {/* Mission Type */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
        <label className="sm:col-span-3 text-right font-medium text-foreground">{$ui("Mission Type")}<span className="text-rose-500">*</span>
        </label>
        <div className="sm:col-span-9">
          <select
            value={missionType}
            onChange={(e) => setMissionType(e.target.value)}
            required
            className="w-full px-3 py-2 bg-white border border-border rounded-md text-xs focus:outline-none focus:border-sky-500 cursor-pointer"
          >
            <option value="">{$ui("Search...")}</option>
            {activeTypes.map((t) => (
              <option key={t.id} value={t.name}>
                {t.code ? $ui("{{value0}} - {{value1}}", { value0: (t.code), value1: (t.name) }) : t.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Mission For */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
        <label className="sm:col-span-3 text-right font-medium text-foreground">{$ui("Mission For")}</label>
        <div className="sm:col-span-9 flex items-center gap-6 text-xs text-foreground">
          {(["daily", "hourly", "half_day"] as const).map((mode) => (
            <label key={mode} className="inline-flex items-center gap-2 cursor-pointer capitalize">
              <input
                type="radio"
                name="missionFor"
                value={mode}
                checked={missionFor === mode}
                onChange={() => {
                  setMissionFor(mode);
                  if (mode === "half_day") setTotalDays(0.5);
                  else if (mode === "hourly") setTotalDays(1);
                }}
                className="text-[#0284c7] focus:ring-sky-500"
              />
              <span>{mode === "half_day" ? $ui("Half Day") : mode === "hourly" ? $ui("Hourly") : $ui("Daily")}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Mission Subject */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
        <label className="sm:col-span-3 text-right font-medium text-foreground">{$ui("Mission Subject")}<span className="text-rose-500">*</span>
        </label>
        <div className="sm:col-span-9">
          <input
            type="text"
            required
            placeholder={$ui("Mission Subject")}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full px-3 py-2 bg-white border border-border rounded-md text-xs focus:outline-none focus:border-sky-500"
          />
        </div>
      </div>

      {/* From Date */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
        <label className="sm:col-span-3 text-right font-medium text-foreground">{$ui("From Date")}<span className="text-rose-500">*</span>
        </label>
        <div className="sm:col-span-9">
          <DatePickerDMY
            required
            value={fromDate}
            onChange={setFromDate}
            placeholder="DD/MM/YYYY"
            className="w-full px-3 py-2 bg-white border border-border rounded-md text-xs focus:outline-none focus:border-sky-500 font-normal tracking-normal pr-9"
          />
        </div>
      </div>

      {/* To Date */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
        <label className="sm:col-span-3 text-right font-medium text-foreground">{$ui("To Date")}<span className="text-rose-500">*</span>
        </label>
        <div className="sm:col-span-9">
          <DatePickerDMY
            required
            value={toDate}
            onChange={setToDate}
            placeholder="DD/MM/YYYY"
            className="w-full px-3 py-2 bg-white border border-border rounded-md text-xs focus:outline-none focus:border-sky-500 font-normal tracking-normal pr-9"
          />
        </div>
      </div>

      {/* From Time & To Time (displayed when Hourly or Half Day is selected) */}
      {(missionFor === "hourly" || missionFor === "half_day") && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
            <label className="sm:col-span-3 text-right font-medium text-foreground">{$ui("From Time")}<span className="text-rose-500">*</span>
            </label>
            <div className="sm:col-span-9">
              <TimeSegmentInput
                value={fromTime}
                onChange={setFromTime}
                defaultTime="08:00 AM"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
            <label className="sm:col-span-3 text-right font-medium text-foreground">{$ui("To Time")}<span className="text-rose-500">*</span>
            </label>
            <div className="sm:col-span-9">
              <TimeSegmentInput
                value={toTime}
                onChange={setToTime}
                defaultTime="05:00 PM"
              />
            </div>
          </div>
        </>
      )}

      {/* Total Days (only shown for Daily missions) */}
      {missionFor === "daily" && (
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
          <label className="sm:col-span-3 text-right font-medium text-foreground">{$ui("Total Days")}<span className="text-rose-500">*</span>
          </label>
          <div className="sm:col-span-9 flex items-center">
            <button
              type="button"
              onClick={() => setTotalDays((d) => Math.max(1, d - 1))}
              className="w-8 h-8 flex items-center justify-center border border-border rounded-l-md hover:bg-accent text-foreground cursor-pointer"
            >
              ‹
            </button>
            <div className="w-16 h-8 flex items-center justify-center border-t border-b border-border text-xs font-bold text-foreground bg-white select-none">
              {totalDays}
            </div>
            <button
              type="button"
              onClick={() => setTotalDays((d) => d + 1)}
              className="w-8 h-8 flex items-center justify-center border border-border rounded-r-md hover:bg-accent text-foreground cursor-pointer"
            >
              ›
            </button>
          </div>
        </div>
      )}

      {/* Mission Detail */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
        <label className="sm:col-span-3 text-right font-medium text-foreground pt-2">{$ui("Mission Detail")}<span className="text-rose-500">*</span>
        </label>
        <div className="sm:col-span-9">
          <textarea
            required
            rows={3}
            placeholder={$ui("Mission Detail")}
            value={detail}
            onChange={(e) => setDetail(e.target.value)}
            className="w-full px-3 py-2 bg-white border border-border rounded-md text-xs focus:outline-none focus:border-sky-500"
          />
        </div>
      </div>

      {/* Remark */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
        <label className="sm:col-span-3 text-right font-medium text-foreground pt-2">{$ui("Remark")}</label>
        <div className="sm:col-span-9">
          <textarea
            rows={2}
            placeholder={$ui("Remark")}
            value={remark}
            onChange={(e) => setRemark(e.target.value)}
            className="w-full px-3 py-2 bg-white border border-border rounded-md text-xs focus:outline-none focus:border-sky-500"
          />
        </div>
      </div>
    </div>
  );
});

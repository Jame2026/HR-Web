import React from "react";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";
import { TimeSegmentInput } from "@/components/common/TimeSegmentInput";
import type { MissionTypeOption } from "../../types";

interface CreateMissionBasicInfoSectionProps {
  isWorkingOutside?: boolean;
  activeMissionTypes: MissionTypeOption[];
  missionType: string;
  setMissionType: (v: string) => void;
  missionFor: "daily" | "hourly" | "half_day";
  setMissionFor: (v: "daily" | "hourly" | "half_day") => void;
  subject: string;
  setSubject: (v: string) => void;
  fromDate: string;
  toDate: string;
  onFromDateChange: (val: string) => void;
  onToDateChange: (val: string) => void;
  fromTime: string;
  setFromTime: (v: string) => void;
  toTime: string;
  setToTime: (v: string) => void;
  totalDays: number;
  setTotalDays: (v: number) => void;
  detail: string;
  setDetail: (v: string) => void;
  remark: string;
  setRemark: (v: string) => void;
}

export const CreateMissionBasicInfoSection: React.FC<CreateMissionBasicInfoSectionProps> = ({
  isWorkingOutside = false,
  activeMissionTypes,
  missionType,
  setMissionType,
  missionFor,
  setMissionFor,
  subject,
  setSubject,
  fromDate,
  toDate,
  onFromDateChange,
  onToDateChange,
  fromTime,
  setFromTime,
  toTime,
  setToTime,
  totalDays,
  setTotalDays,
  detail,
  setDetail,
  remark,
  setRemark,
}) => {
  return (
    <div className="space-y-4 pt-6 border-t border-slate-100 dark:border-slate-800">
      <h2 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">
        {isWorkingOutside ? "WORKING OUTSIDE INFORMATION" : "BASIC INFORMATION"}
      </h2>

      {/* Work type dropdown */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
        <label className="sm:col-span-2 sm:text-right font-medium text-slate-700 dark:text-slate-300 text-xs">
          {isWorkingOutside ? "Work Type" : "Mission Type"} <span className="text-rose-500">*</span>
        </label>
        <div className="sm:col-span-10">
          <select
            value={missionType}
            onChange={(e) => setMissionType(e.target.value)}
            className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-xs focus:outline-none focus:border-sky-500 text-slate-800 dark:text-slate-100 shadow-2xs"
          >
            {activeMissionTypes.map((t) => (
              <option key={t.id} value={t.name}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Duration (Daily / Hourly / Half Day) */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
        <label className="sm:col-span-2 sm:text-right font-medium text-slate-700 dark:text-slate-300 text-xs">
          {isWorkingOutside ? "Work Duration" : "Mission For"}
        </label>
        <div className="sm:col-span-10 flex items-center gap-6 pt-0.5">
          <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-slate-700 dark:text-slate-300">
            <input
              type="radio"
              name="workDuration"
              value="daily"
              checked={missionFor === "daily"}
              onChange={() => setMissionFor("daily")}
              className="text-[#0284c7] focus:ring-sky-500"
            />
            <span>Daily</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-slate-700 dark:text-slate-300">
            <input
              type="radio"
              name="workDuration"
              value="hourly"
              checked={missionFor === "hourly"}
              onChange={() => setMissionFor("hourly")}
              className="text-[#0284c7] focus:ring-sky-500"
            />
            <span>Hourly</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-slate-700 dark:text-slate-300">
            <input
              type="radio"
              name="workDuration"
              value="half_day"
              checked={missionFor === "half_day"}
              onChange={() => setMissionFor("half_day")}
              className="text-[#0284c7] focus:ring-sky-500"
            />
            <span>Half Day</span>
          </label>
        </div>
      </div>

      {/* Subject */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
        <label className="sm:col-span-2 sm:text-right font-medium text-slate-700 dark:text-slate-300 text-xs">
          {isWorkingOutside ? "Working Outside Subject" : "Mission Subject"} <span className="text-rose-500">*</span>
        </label>
        <div className="sm:col-span-10">
          <input
            type="text"
            required
            placeholder={isWorkingOutside ? "Working Outside Subject" : "Mission Subject"}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-xs focus:outline-none focus:border-sky-500 text-slate-800 dark:text-slate-100 shadow-2xs"
          />
        </div>
      </div>

      {/* From Date */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
        <label className="sm:col-span-2 sm:text-right font-medium text-slate-700 dark:text-slate-300 text-xs">
          From Date <span className="text-rose-500">*</span>
        </label>
        <div className="sm:col-span-10">
          <DatePickerDMY
            value={fromDate}
            onChange={onFromDateChange}
            placeholder="DD/MM/YYYY"
          />
        </div>
      </div>

      {/* To Date */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
        <label className="sm:col-span-2 sm:text-right font-medium text-slate-700 dark:text-slate-300 text-xs">
          To Date <span className="text-rose-500">*</span>
        </label>
        <div className="sm:col-span-10">
          <DatePickerDMY
            value={toDate}
            onChange={onToDateChange}
            placeholder="DD/MM/YYYY"
          />
        </div>
      </div>

      {missionFor !== "daily" && (
        <>
          {/* From Time */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
            <label className="sm:col-span-2 sm:text-right font-medium text-slate-700 dark:text-slate-300 text-xs">
              From Time <span className="text-rose-500">*</span>
            </label>
            <div className="sm:col-span-10">
              <TimeSegmentInput value={fromTime} onChange={setFromTime} />
            </div>
          </div>

          {/* To Time */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
            <label className="sm:col-span-2 sm:text-right font-medium text-slate-700 dark:text-slate-300 text-xs">
              To Time <span className="text-rose-500">*</span>
            </label>
            <div className="sm:col-span-10">
              <TimeSegmentInput value={toTime} onChange={setToTime} />
            </div>
          </div>
        </>
      )}

      {/* Total Days */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
        <label className="sm:col-span-2 sm:text-right font-medium text-slate-700 dark:text-slate-300 text-xs">
          Total Days
        </label>
        <div className="sm:col-span-10">
          <input
            type="number"
            min={1}
            value={totalDays}
            onChange={(e) => setTotalDays(Math.max(1, parseInt(e.target.value) || 1))}
            className="w-32 px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-xs focus:outline-none focus:border-sky-500 text-slate-800 dark:text-slate-100 shadow-2xs"
          />
        </div>
      </div>

      {/* Detail */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
        <label className="sm:col-span-2 sm:text-right font-medium text-slate-700 dark:text-slate-300 text-xs pt-2">
          Detail <span className="text-rose-500">*</span>
        </label>
        <div className="sm:col-span-10">
          <textarea
            rows={3}
            required
            placeholder="Detail"
            value={detail}
            onChange={(e) => setDetail(e.target.value)}
            className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-xs focus:outline-none focus:border-sky-500 text-slate-800 dark:text-slate-100 shadow-2xs resize-y"
          />
        </div>
      </div>

      {/* Remark */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
        <label className="sm:col-span-2 sm:text-right font-medium text-slate-700 dark:text-slate-300 text-xs pt-2">
          Remark
        </label>
        <div className="sm:col-span-10">
          <textarea
            rows={3}
            placeholder="Remark"
            value={remark}
            onChange={(e) => setRemark(e.target.value)}
            className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-xs focus:outline-none focus:border-sky-500 text-slate-800 dark:text-slate-100 shadow-2xs resize-y"
          />
        </div>
      </div>
    </div>
  );
};


import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useEffect, useMemo } from "react";
import { fetchMissionTypes } from "@/features/missions";
import type { MissionTypeOption } from "@/features/missions";
import type { Task } from "@/features/missions";
import type { LocationData } from "./TaskOutsideWorkMissionForm";
import { TaskMissionScheduleLocation } from "./TaskMissionScheduleLocation";

interface TaskMissionWorkFieldsProps {
  missionType: string;
  setMissionType: (t: string) => void;
  missionFor: "daily" | "hourly" | "half_day";
  setMissionFor: (m: "daily" | "hourly" | "half_day") => void;
  subject: string;
  setSubject: (s: string) => void;
  fromDate: string;
  setFromDate: (d: string) => void;
  toDate: string;
  setToDate: (d: string) => void;
  totalDays: number;
  setTotalDays: (v: number | ((prev: number) => number)) => void;
  priority: Task["priority"];
  setPriority: (p: Task["priority"]) => void;
  location: LocationData | null;
  setLocation: (loc: LocationData | null) => void;
  detail: string;
  setDetail: (d: string) => void;
  remark: string;
  setRemark: (r: string) => void;
}

export const TaskMissionWorkFields = memo(function TaskMissionWorkFields({
  missionType,
  setMissionType,
  missionFor,
  setMissionFor,
  subject,
  setSubject,
  fromDate,
  setFromDate,
  toDate,
  setToDate,
  totalDays,
  setTotalDays,
  priority,
  setPriority,
  location,
  setLocation,
  detail,
  setDetail,
  remark,
  setRemark,
}: TaskMissionWorkFieldsProps) {
  const $ui = useAppUiText();
  const [types, setTypes] = useState<MissionTypeOption[]>([]);

  useEffect(() => {
    let active = true;
    fetchMissionTypes().then((data) => {
      if (active && data) setTypes(data);
    }).catch(() => { /* ignore */ });
    return () => { active = false; };
  }, []);

  const activeTypes = useMemo(() => {
    return types.filter((t) => (t.status || "").toLowerCase() === "active");
  }, [types]);
  return (
    <div className="space-y-4 pt-4 border-t border-border">
      <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">{$ui("MISSION / OUTSIDE WORK INFO")}</h3>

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
                name="missionForRadio"
                value={mode}
                checked={missionFor === mode}
                onChange={() => setMissionFor(mode)}
                className="text-[#0284c7] focus:ring-sky-500"
              />
              <span>{mode === "half_day" ? $ui("Half Day") : mode}</span>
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
            placeholder={$ui("e.g. Site Survey at Toul Kork, Client Demo")}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full px-3 py-2 bg-white border border-border rounded-md text-xs focus:outline-none focus:border-sky-500"
          />
        </div>
      </div>

      {/* Priority */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
        <label className="sm:col-span-3 text-right font-medium text-foreground">{$ui("Priority")}</label>
        <div className="sm:col-span-9">
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as Task["priority"])}
            className="w-full px-3 py-2 bg-white border border-border rounded-md text-xs focus:outline-none focus:border-sky-500 cursor-pointer"
          >
            <option value="low">{$ui("Low")}</option>
            <option value="medium">{$ui("Medium")}</option>
            <option value="high">{$ui("High")}</option>
            <option value="urgent">{$ui("Urgent")}</option>
          </select>
        </div>
      </div>

      {/* Dates, Stepper & GPS Location */}
      <TaskMissionScheduleLocation
        fromDate={fromDate}
        setFromDate={setFromDate}
        toDate={toDate}
        setToDate={setToDate}
        totalDays={totalDays}
        setTotalDays={setTotalDays}
        location={location}
        setLocation={setLocation}
      />

      {/* Mission Detail */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
        <label className="sm:col-span-3 text-right font-medium text-foreground pt-2">{$ui("Mission Detail")}<span className="text-rose-500">*</span>
        </label>
        <div className="sm:col-span-9">
          <textarea
            required
            rows={3}
            placeholder={$ui("Outline objectives, tasks, client points of contact, or expected outcomes")}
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
            placeholder={$ui("Optional remarks, logistics instructions, or transport arrangements")}
            value={remark}
            onChange={(e) => setRemark(e.target.value)}
            className="w-full px-3 py-2 bg-white border border-border rounded-md text-xs focus:outline-none focus:border-sky-500"
          />
        </div>
      </div>
    </div>
  );
});

import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";
import { TimeSegmentInput } from "@/components/common/TimeSegmentInput";
import type { MissionTypeOption } from "../../types";
import { FieldRow, INPUT, SECTION_CARD, SECTION_FIELDS, SECTION_TITLE, TEXTAREA } from "./createFormStyles";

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
  const $ui = useAppUiText();
  const radio = (value: "daily" | "hourly" | "half_day", label: string) => (
    <label className="inline-flex items-center gap-2 cursor-pointer text-sm text-foreground">
      <input
        type="radio"
        name="workDuration"
        value={value}
        checked={missionFor === value}
        onChange={() => setMissionFor(value)}
        className="text-[#0284c7] focus:ring-sky-500"
      />
      <span>{label}</span>
    </label>
  );

  return (
    <div className={SECTION_CARD}>
      <h2 className={`${SECTION_TITLE} mb-5`}>
        {isWorkingOutside ? $ui("WORKING OUTSIDE INFORMATION") : $ui("BASIC INFORMATION")}
      </h2>

      <div className={SECTION_FIELDS}>
        <FieldRow label={isWorkingOutside ? $ui("Work Type") : $ui("Mission Type")} required>
          <select value={missionType} onChange={(e) => setMissionType(e.target.value)} className={INPUT}>
            {activeMissionTypes.map((t) => (
              <option key={t.id} value={t.name}>
                {t.name}
              </option>
            ))}
          </select>
        </FieldRow>

        <FieldRow label={isWorkingOutside ? $ui("Work Duration") : $ui("Mission For")}>
          <div className="flex flex-wrap items-center gap-6 min-h-[36px]">
            {radio("daily", $ui("Daily"))}
            {radio("hourly", $ui("Hourly"))}
            {radio("half_day", $ui("Half Day"))}
          </div>
        </FieldRow>

        <FieldRow label={isWorkingOutside ? $ui("Working Outside Subject") : $ui("Mission Subject")} required>
          <input
            type="text"
            required
            placeholder={isWorkingOutside ? $ui("Working Outside Subject") : $ui("Mission Subject")}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className={INPUT}
          />
        </FieldRow>

        <FieldRow label={$ui("From Date")} required>
          <DatePickerDMY value={fromDate} onChange={onFromDateChange} className={`${INPUT} font-medium`} />
        </FieldRow>

        <FieldRow label={$ui("To Date")} required>
          <DatePickerDMY value={toDate} onChange={onToDateChange} className={`${INPUT} font-medium`} />
        </FieldRow>

        {missionFor !== "daily" && (
          <>
            <FieldRow label={$ui("From Time")} required>
              <TimeSegmentInput value={fromTime} onChange={setFromTime} />
            </FieldRow>
            <FieldRow label={$ui("To Time")} required>
              <TimeSegmentInput value={toTime} onChange={setToTime} />
            </FieldRow>
          </>
        )}

        <FieldRow label={$ui("Total Days")}>
          <input
            type="number"
            required
            min={1}
            max={365}
            value={totalDays || ""}
            onChange={(e) => setTotalDays(Number(e.target.value))}
            className={`${INPUT} sm:max-w-[10rem]`}
          />
        </FieldRow>

        <FieldRow label={$ui("Detail")} required>
          <textarea
            rows={3}
            required
            placeholder={$ui("Detail")}
            value={detail}
            onChange={(e) => setDetail(e.target.value)}
            className={TEXTAREA}
          />
        </FieldRow>

        <FieldRow label={$ui("Remark")}>
          <textarea
            rows={3}
            placeholder={$ui("Remark")}
            value={remark}
            onChange={(e) => setRemark(e.target.value)}
            className={TEXTAREA}
          />
        </FieldRow>
      </div>
    </div>
  );
};

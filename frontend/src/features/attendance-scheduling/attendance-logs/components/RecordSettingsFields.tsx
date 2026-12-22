import { useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import {
  columnNames, columnStyle, textSizes, weights, type ColumnName, type ColumnStyles,
} from "./recordAppearance";

const field = "mt-1.5 h-10 w-full rounded-lg border border-input bg-card px-3 text-sm font-normal text-foreground";
const grid = "grid grid-cols-2 gap-4 px-4 py-5 text-xs font-medium sm:px-6";
const samples: Record<ColumnName, string> = {
  HRS: "S / C / L", "Work Schedule(Hour)": "176", "On Duty Hour": "176 / 174 / 2",
  "Shift Code": "AM", "Shift Name": "Morning", Time: "08:00 – 16:00", "Late & Grace Policy": "Late: 15m",
  Color: "Blue", "Total Hours": "8", Title: "Weekdays", "Schedule Template Info": "AM AM AM AM AM OFF OFF",
  "Day Off/Weekend": "2", "Working Days": "5", "Total Employee": "12",
  "No.": "01", Date: "18/12/2026", Employee: "Alex Chan", Position: "Designer", Division: "Operations",
  Department: "Marketing", "Join Date": "01/03/2024", Contract: "Permanent", Rate: "$850.00",
  "Effective date": "01/12/2026", "Status Type": "Promote", "Employee Code": "168", "Employee Name": "Alex Chan",
  "Business Unit": "UNI", Site: "UNI Building", "Contract Type": "2-YEAR FDC",
  Schedules: "09:00 AM - 06:00 PM", "Clock In-Out": "08:58 → 18:00", Status: "Pending",
  "Overtime Type": "Normal Overtime", "Time In": "17:00", "Time Out": "19:00", Hours: "2", Reason: "Site visit",
  "Adjustment Date": "18/12/2026", "Requested Time": "09:00 – 18:00", Remark: "Updated schedule",
  "Leave Type": "Annual Leave", "Mission Type": "Official Mission", Subject: "Site inspection",
  "Exit Type": "Resignation", "Pay Info": "—",
  "Warning Type": "First Written Warning", "Warning Date": "18/12/2026",
  "Description of Violation": "Repeated late arrival", "Employee Promise": "Will follow schedule",
  "Filing Date": "18/12/2026", "Filed by": "Alex Chan",
  "Complaint/Suggestion To": "HR Department", Comment: "Under review",
  BU: "PINEX AGRO CO., LTD", "Device Name": "MB460 Plus", Brand: "ZK",
  Description: "ZKTeco K40 / SilkBio", "Last Synchronized": "21/12/2026 1:40:27 PM",
  "Site Name": "UNI Holding", "Location Name": "UNI Building",
};

function SelectField({ label, value, options, change }: Readonly<{
  label: string;
  value?: string;
  options: string[];
  change: (next: string) => void;
}>) {
  const $ui = useUiText();
  return (
    <label>{label}
      <select className={field} value={value ?? ""} onChange={event => change(event.target.value)}>
        <option value="">{$ui("Default")}</option>
        {options.map(option => <option key={option} value={option}>{$ui(option)}</option>)}
      </select>
    </label>
  );
}

function ColorField({ label, value, change }: Readonly<{
  label: string;
  value?: string;
  change: (next?: string) => void;
}>) {
  const $ui = useUiText();
  return (
    <div>
      <span>{label}</span>
      <div className={`${field} flex items-center gap-2 px-2`}>
        <input type="color" aria-label={label} className="h-8 w-8 shrink-0 cursor-pointer bg-transparent"
          value={value ?? "#334155"} onChange={event => change(event.target.value)} />
        <span className="truncate text-xs">{value ?? $ui("Default")}</span>
        <button type="button" disabled={!value} className="ml-auto text-muted-foreground disabled:opacity-30"
          aria-label={`${$ui("Reset")} ${label}`} onClick={() => change()}>
          <i className="ri-arrow-go-back-line" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function ColumnFields({ value = {}, change, options = columnNames }: Readonly<{
  options?: readonly ColumnName[];
  value?: ColumnStyles;
  change: (next: ColumnStyles) => void;
}>) {
  const $ui = useUiText();
  const [name, setName] = useState<ColumnName>(() =>
    options.find(column => column === "Employee" || column === "Shift Name" || column === "Title") ?? options[0]
  );
  const current = value[name] ?? {};
  const update = (patch: typeof current) => change({ ...value, [name]: { ...current, ...patch } });
  const style = columnStyle(current);
  return (
    <div className={grid}>
      <label>{$ui("Column")}
        <select className={field} value={name} onChange={event => setName(options[event.target.selectedIndex])}>
          {options.map(column => <option key={column} value={column}>{$ui(column)}</option>)}
        </select>
      </label>
      <label>{$ui("Column heading")}
        <input className={field} maxLength={40} placeholder={$ui(name)} value={current.label ?? ""}
          onChange={event => update({ label: event.target.value })} />
      </label>
      <SelectField label={$ui("Text size (px)")} value={current.size} options={textSizes} change={size => update({ size })} />
      <SelectField label={$ui("Font weight")} value={current.weight} options={Object.keys(weights)} change={weight => update({ weight })} />
      <ColorField label={$ui("Text color")} value={current.color} change={color => update({ color })} />
      <button type="button" className="self-end py-3 text-primary" onClick={() => change({ ...value, [name]: undefined })}>
        {$ui("Reset column")}
      </button>
      <div className="col-span-2">
        {$ui("Preview")}
        <div className="mt-1.5 overflow-hidden rounded-xl border">
          <div className="break-words bg-muted px-4 py-2 font-bold" style={style}>{current.label?.trim() || $ui(name)}</div>
          <div className="border-t px-4 py-3" style={style}>{name === "Status" && options === columnNames ? "No Clock Out" : samples[name]}</div>
        </div>
      </div>
    </div>
  );
}

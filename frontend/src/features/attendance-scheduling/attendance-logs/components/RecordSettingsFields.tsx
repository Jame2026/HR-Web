import { filterCategories } from "./recordVisibility";
import { useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import {
  columnNames, columnStyle, controlHeights, controlStyle, corners, textSizes, weights,
  filterFields, type RequestModule, type ColumnName, type ColumnStyles, type FilterStyle,
} from "./recordAppearance";

const field = "mt-1.5 h-10 w-full rounded-lg border border-input bg-card px-3 text-sm font-normal text-foreground";
const grid = "grid grid-cols-2 gap-4 px-4 py-5 text-xs font-medium sm:px-6";
const samples: Record<ColumnName, string> = {
  "No.": "01", Date: "18/12/2026", Employee: "Alex Chan", Position: "Designer", Division: "Operations",
  Department: "Marketing", Schedules: "09:00 AM - 06:00 PM", "Clock In-Out": "08:58 → 18:00", Status: "Pending",
  "Overtime Type": "Normal Overtime", "Time In": "17:00", "Time Out": "19:00", Hours: "2", Reason: "Site visit",
  "Adjustment Date": "18/12/2026", "Requested Time": "09:00 – 18:00", Remark: "Updated schedule",
  "Leave Type": "Annual Leave", "Mission Type": "Official Mission", Subject: "Site inspection",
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
  const [name, setName] = useState<ColumnName>("Employee");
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

export function FilterFields({ value = {}, change, module, searchHint = "Search name, notes" }: Readonly<{
  module?: RequestModule;
  searchHint?: string;
  value?: FilterStyle;
  change: (next: FilterStyle) => void;
}>) {
  const $ui = useUiText();
  const fields = filterFields[module ?? "attendance"];
  const style = controlStyle(value);
  return (
    <div className={grid}>
      <label>{$ui("Search placeholder")}
        <input className={field} maxLength={40} placeholder={$ui(searchHint)} value={value.placeholder ?? ""}
          onChange={event => change({ ...value, placeholder: event.target.value })} />
      </label>
      {fields.map(({ key, name, placeholder }) => (
        <label key={key}>{$ui(!module && key === "label" ? "Filter button label" : name)}
          <input className={field} maxLength={40} placeholder={$ui(placeholder)} value={value[key] ?? ""}
            onChange={event => change({ ...value, [key]: event.target.value })} />
        </label>
      ))}
      {fields.some(field => field.name === "Filters") && (
        <fieldset className="col-span-2 grid grid-cols-2 gap-4">
          <legend className="mb-3 font-semibold">{$ui("Employee Filters")}</legend>
          {filterCategories.map(({ id, label }) => (
            <label key={id}>{$ui(label)}
              <input className={field} maxLength={40} placeholder={$ui(label)} value={value.categoryLabels?.[id] ?? ""}
                onChange={event => change({ ...value, categoryLabels: { ...value.categoryLabels, [id]: event.target.value } })} />
            </label>
          ))}
        </fieldset>
      )}
      <SelectField label={$ui("Control height")} value={value.height} options={Object.keys(controlHeights)} change={height => change({ ...value, height })} />
      <SelectField label={$ui("Shape")} value={value.shape} options={Object.keys(corners)} change={shape => change({ ...value, shape })} />
      <SelectField label={$ui("Text size (px)")} value={value.size} options={textSizes} change={size => change({ ...value, size })} />
      <ColorField label={$ui("Border color")} value={value.border} change={border => change({ ...value, border })} />
      <div className="col-span-2">
        {$ui("Preview")}
        <div className="mt-1.5 flex flex-wrap gap-2 rounded-xl border bg-muted/40 p-3">
          <div className="flex h-10 min-w-32 flex-1 items-center gap-2 rounded-lg border bg-card px-3 text-muted-foreground" style={style}>
            <i className="ri-search-line" aria-hidden="true" />
            <span className="truncate">{value.placeholder?.trim() || $ui(searchHint)}</span>
          </div>
          {fields.map(({ key, placeholder }) => (
            <div key={key} className="flex h-10 max-w-full items-center gap-2 rounded-lg border bg-card px-3" style={style}>
              <span className="truncate">{value[key]?.trim() || $ui(placeholder)}</span>
              <i className="ri-arrow-down-s-line" aria-hidden="true" />
            </div>
          ))}
        </div>
      </div>
      <button type="button" className="col-span-2 justify-self-end text-primary" onClick={() => change({})}>{$ui("Reset filters")}</button>
    </div>
  );
}

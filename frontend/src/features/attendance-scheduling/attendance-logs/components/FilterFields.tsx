import { useId, type ReactNode } from "react";
import { useUiText } from "@/hooks/useUiText";
import { controlHeights, controlStyle, corners, filterFields, textSizes, type FilterStyle, type RequestModule } from "./recordAppearance";
import { filterCategories } from "./recordVisibility";
import { MonthlyFilterPreview } from "../../monthly-schedule/MonthlyFilterPreview";

const palette = [
  ["Gray", "#64748b"], ["Blue", "#2563eb"], ["Green", "#059669"],
  ["Purple", "#9333ea"], ["Orange", "#ea580c"],
] as const;
const sizeNames = ["Extra small", "Small", "Medium", "Large", "Extra large", "Largest"];
const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";
const choice = "flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-lg border px-1 text-xs font-medium transition-colors hover:bg-accent aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-primary";

function LabelField({ label, original, value, change }: Readonly<{
  label: string;
  original: string;
  value?: string;
  change: (value: string) => void;
}>) {
  const ui = useUiText();
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-sm font-medium">{label}</label>
      <div className="relative mt-1.5">
        <input id={id} maxLength={40} placeholder={original} value={value ?? ""}
          className={`h-11 w-full rounded-lg border border-input bg-background pl-3 pr-10 text-sm placeholder:text-muted-foreground ${focus}`}
          onChange={event => change(event.target.value)} />
        {value && (
          <button type="button" aria-label={`${ui("Reset")} ${label}`} title={ui("Reset")}
            className={`absolute inset-y-1 right-1 w-9 rounded-md text-muted-foreground hover:bg-muted ${focus}`}
            onClick={() => change("")}>
            <i className="ri-arrow-go-back-line" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

function ChoiceGroup({ title, changed, reset, children }: Readonly<{
  title: string;
  changed?: string;
  reset: () => void;
  children: ReactNode;
}>) {
  const ui = useUiText();
  return (
    <div role="group" aria-label={title}>
      <div className="mb-2 flex min-h-6 items-center justify-between gap-2">
        <span className="text-sm font-medium">{title}</span>
        {changed ? (
          <button type="button" className={`rounded px-1 text-xs font-medium text-primary hover:underline ${focus}`}
            aria-label={`${ui("Reset")} ${title}`} onClick={reset}>{ui("Reset")}</button>
        ) : <span className="text-xs text-muted-foreground">{ui("Default")}</span>}
      </div>
      {children}
    </div>
  );
}

function Appearance({ value, change }: Readonly<{ value: FilterStyle; change: (next: FilterStyle) => void }>) {
  const ui = useUiText();
  const custom = value.border && !palette.some(([, color]) => value.border === color);
  return (
    <section className="min-w-0 space-y-4">
      <h2 className="flex items-center gap-2 font-semibold">
        <i className="ri-palette-line text-primary" aria-hidden="true" />{ui("Appearance")}
      </h2>
      {(["height", "shape"] as const).map(key => (
        <ChoiceGroup key={key} title={key === "height" ? ui("Height") : ui("Corners")}
          changed={value[key]} reset={() => change({ ...value, [key]: undefined })}>
          <div className="grid grid-cols-3 gap-2">
            {Object.entries(key === "height" ? controlHeights : corners).map(([name, amount]) => (
              <button key={name} type="button" aria-pressed={value[key] === name}
                className={`${choice} ${focus} flex-col gap-1 py-2 sm:flex-row`}
                onClick={() => change({ ...value, [key]: name })}>
                <span aria-hidden="true" className="w-6 shrink-0 border-[1.5px] border-current"
                  style={key === "height" ? { height: amount - 24, borderRadius: 3 } : { height: 15, borderRadius: amount }} />
                {ui(name)}
              </button>
            ))}
          </div>
        </ChoiceGroup>
      ))}
      <ChoiceGroup title={ui("Text size")} changed={value.size} reset={() => change({ ...value, size: undefined })}>
        <div className="grid grid-cols-6 gap-1.5">
          {textSizes.map((size, index) => (
            <button type="button" key={size} className={`${choice} ${focus}`} aria-pressed={value.size === size}
              aria-label={ui(sizeNames[index])} title={ui(sizeNames[index])} style={{ fontSize: Number(size) }}
              onClick={() => change({ ...value, size })}>Aa</button>
          ))}
        </div>
        <div className="mt-1 flex justify-between text-xs text-muted-foreground">
          <span>{ui("Small")}</span><span>{ui("Large")}</span>
        </div>
      </ChoiceGroup>
      <ChoiceGroup title={ui("Border color")} changed={value.border} reset={() => change({ ...value, border: undefined })}>
        <div className="flex flex-wrap items-center gap-1.5">
          {palette.map(([name, color]) => (
            <button type="button" key={color} aria-label={ui(name)} title={ui(name)} aria-pressed={value.border === color}
              className={`grid size-10 place-items-center rounded-full border-2 border-transparent aria-pressed:border-current ${focus}`}
              style={{ color }} onClick={() => change({ ...value, border: color })}>
              <span className="grid size-7 place-items-center rounded-full text-white" style={{ backgroundColor: color }}>
                {value.border === color && <i className="ri-check-line" aria-hidden="true" />}
              </span>
            </button>
          ))}
          <label className="relative flex h-10 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm focus-within:ring-2 focus-within:ring-ring">
            <span className="size-4 rounded-full border border-input" style={{ background: custom ? value.border : "conic-gradient(#e44, #fb4, #4b8, #58f, #c5d, #e44)" }} />
            {ui("Custom")}
            <input type="color" className="absolute inset-0 h-full w-full cursor-pointer opacity-0" value={value.border ?? "#334155"}
              onChange={event => change({ ...value, border: event.target.value })} />
          </label>
        </div>
      </ChoiceGroup>
    </section>
  );
}

export function FilterFields({ value = {}, change, module, searchHint = "Search name, notes" }: Readonly<{
  module?: RequestModule;
  searchHint?: string;
  value?: FilterStyle;
  change: (next: FilterStyle) => void;
}>) {
  const ui = useUiText();
  const fields = filterFields[module ?? "attendance"];
  const style = controlStyle(value);
  return (
    <div className="min-w-0">
      <section className="rounded-t-xl border-b bg-muted/40 px-4 py-4 sm:px-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <i className="ri-eye-line text-primary" aria-hidden="true" />{ui("Live preview")}
          </h2>
          <button type="button" className={`flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-primary hover:bg-primary/10 ${focus}`}
            onClick={() => change({})}>
            <i className="ri-arrow-go-back-line" aria-hidden="true" />{ui("Reset filters")}
          </button>
        </div>
        {module === "attendance-schedule" ? <MonthlyFilterPreview value={value} /> : (
        <div className="flex flex-wrap gap-2 text-sm">
          <div className="flex h-10 w-full min-w-0 items-center gap-2 rounded-lg border border-input bg-background px-3 text-muted-foreground sm:w-72" style={style}>
            <i className="ri-search-line" aria-hidden="true" />
            <span className="truncate">{value.placeholder?.trim() || ui(searchHint)}</span>
          </div>
          {fields.map(({ key, placeholder }) => (
            <div key={key} className="flex h-10 max-w-full items-center gap-3 rounded-lg border border-input bg-background px-3" style={style}>
              <span className="truncate">{value[key]?.trim() || ui(placeholder)}</span>
              <i className="ri-arrow-down-s-line" aria-hidden="true" />
            </div>
          ))}
        </div>
        )}
      </section>
      <div className="grid min-w-0 gap-6 p-4 sm:p-6 lg:grid-cols-2 lg:gap-8">
        <section className="min-w-0 border-b pb-6 lg:border-b-0 lg:border-r lg:pb-0 lg:pr-8">
          <h2 className="flex items-center gap-2 font-semibold">
            <i className="ri-text text-primary" aria-hidden="true" />{ui("Text and labels")}
          </h2>
          <p className="mb-4 mt-1 text-sm text-muted-foreground">{ui("Leave a box empty to use the original wording.")}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <LabelField label={ui("Search hint")} original={ui(searchHint)} value={value.placeholder}
                change={placeholder => change({ ...value, placeholder })} />
            </div>
            {fields.map(({ key, name, placeholder }) => (
              <LabelField key={key} label={ui(name)} original={ui(placeholder)} value={value[key]}
                change={text => change({ ...value, [key]: text })} />
            ))}
          </div>
          {fields.some(field => field.name === "Filters") && (
            <details className="group mt-5 rounded-lg border">
              <summary className={`flex min-h-11 cursor-pointer list-none items-center justify-between rounded-lg px-3 text-sm font-medium hover:bg-muted ${focus}`}>
                {ui("Employee Filters")}
                <i className="ri-arrow-down-s-line text-lg group-open:rotate-180" aria-hidden="true" />
              </summary>
              <div className="grid gap-3 border-t p-3 sm:grid-cols-2">
                {filterCategories.map(({ id, label }) => (
                  <LabelField key={id} label={ui(label)} original={ui(label)} value={value.categoryLabels?.[id]}
                    change={text => change({ ...value, categoryLabels: { ...value.categoryLabels, [id]: text } })} />
                ))}
              </div>
            </details>
          )}
        </section>
        <Appearance value={value} change={change} />
      </div>
    </div>
  );
}

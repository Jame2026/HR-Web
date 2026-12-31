import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { breakMinutes, formatDuration, overlapsAnother, windowMinutes, type ShiftFormValues, type ShiftWindow } from "./shiftRules";
import { cardClass, checkboxClass, checkboxLabelClass, errorClass, focusRing, headingClass, inputClass, labelClass, mutedClass, outlineButtonClass } from "./shiftStyles";

interface Props {
  id: string;
  values: ShiftFormValues;
  overlap: boolean;
  zeroHours: boolean;
  breakTime: boolean;
  onChange: (patch: Partial<ShiftFormValues>) => void;
}

export function ShiftTimeTable({ id, values, overlap, zeroHours, breakTime, onChange }: Readonly<Props>) {
  const $ui = useAppUiText();
  const { windows } = values;
  const setWindows = (next: ShiftWindow[]) => onChange({ windows: next });
  const update = (rowId: string, patch: Partial<ShiftWindow>) =>
    setWindows(windows.map((row) => (row.id === rowId ? { ...row, ...patch } : row)));
  const addWindow = () =>
    setWindows([...windows, { id: String(Date.now()), time_in: "09:00", time_out: "18:00" }]);

  return (
    <section className={`${cardClass} space-y-4`} aria-labelledby={`${id}-table`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={`${id}-table`} className={headingClass}>{$ui("Time table")}</h2>
        <button type="button" onClick={addWindow} className={outlineButtonClass}>{$ui("+ Add shift window")}</button>
      </div>

      {windows.map((row, index) => (
        <fieldset key={row.id} className="grid grid-cols-2 items-end gap-3 sm:grid-cols-[1fr_1fr_80px_44px]">
          <legend className="sr-only">{$ui("Shift window {{value0}}", { value0: index + 1 })}</legend>
          {(["time_in", "time_out"] as const).map((field) => (
            <div key={field}>
              <label htmlFor={`${id}-${row.id}-${field}`} className={labelClass}>{$ui(field === "time_in" ? "Time in" : "Time out")}</label>
              <input
                id={`${id}-${row.id}-${field}`}
                type="time"
                aria-invalid={windowMinutes(row) === 0 || overlapsAnother(row, windows)}
                aria-describedby={overlap || zeroHours ? `${id}-time-errors` : undefined}
                value={row[field]}
                onChange={(e) => update(row.id, { [field]: e.target.value })}
                className={inputClass}
              />
            </div>
          ))}
          <div>
            <span className={labelClass}>{$ui("Work hours")}</span>
            <output className="flex h-12 items-center text-sm font-bold text-[#111827] dark:text-foreground">{formatDuration(Math.max(0, windowMinutes(row) - breakMinutes(values)))}</output>
          </div>
          <button
            type="button"
            disabled={windows.length === 1}
            aria-label={$ui("Delete shift window {{value0}}", { value0: index + 1 })}
            onClick={() => setWindows(windows.filter((other) => other.id !== row.id))}
            className={`mb-0.5 inline-flex size-11 cursor-pointer items-center justify-center rounded-[12px] border border-[#D9DEE7] text-[#4B5563] hover:text-[#B4182F] disabled:cursor-not-allowed disabled:opacity-40 dark:border-border dark:text-muted-foreground ${focusRing}`}
          >
            <i className="ri-delete-bin-line" aria-hidden="true" />
          </button>
        </fieldset>
      ))}

      {windows.length === 1 ? (
        <fieldset className="space-y-3">
          <legend className={labelClass}>{$ui("Break")}</legend>
          <div className="flex flex-wrap gap-x-6">
            {([["own", "Set break time"], ["company", "Company break"], ["none", "No break"]] as const).map(([mode, label]) => (
              <label key={mode} className={checkboxLabelClass}>
                <input type="radio" name={`${id}-break-mode`} className={checkboxClass} checked={values.breakMode === mode} onChange={() => onChange({ breakMode: mode })} />
                {$ui(label)}
              </label>
            ))}
          </div>
          {values.breakMode === "own" && (
            <div className="grid grid-cols-2 gap-3 sm:max-w-md">
              {([["breakFrom", "Break from"], ["breakTo", "Break to"]] as const).map(([field, label]) => (
                <div key={field}>
                  <label htmlFor={`${id}-${field}`} className={labelClass}>{$ui(label)}</label>
                  <input
                    id={`${id}-${field}`}
                    type="time"
                    aria-invalid={breakTime}
                    aria-describedby={breakTime ? `${id}-time-errors` : undefined}
                    value={values[field]}
                    onChange={(e) => onChange({ [field]: e.target.value })}
                    className={inputClass}
                  />
                </div>
              ))}
            </div>
          )}
        </fieldset>
      ) : (
        <p className={`text-sm ${mutedClass}`}>{$ui("The gap between shift windows is the unpaid break.")}</p>
      )}

      <div id={`${id}-time-errors`} role="alert">
        {breakTime && <p className={errorClass}>{$ui("The break must be inside the shift hours.")}</p>}
        {overlap && <p className={errorClass}>{$ui("These shift windows overlap. Change one of the times.")}</p>}
        {zeroHours && <p className={errorClass}>{$ui("Work hours are zero. Check the times and break.")}</p>}
      </div>
    </section>
  );
}

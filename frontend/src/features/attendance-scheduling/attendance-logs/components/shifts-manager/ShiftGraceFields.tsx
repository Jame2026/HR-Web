import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { ShiftFormValues } from "./shiftRules";
import { cardClass, checkboxClass, checkboxLabelClass, focusRing, headingClass, inputClass, labelClass, mutedClass } from "./shiftStyles";

interface Props {
  id: string;
  values: ShiftFormValues;
  onChange: (patch: Partial<ShiftFormValues>) => void;
}

const GRACE_FIELDS = [
  { key: "lateGrace", label: "Late arrival grace", presets: [0, 5, 15, 30] },
  { key: "earlyGrace", label: "Early departure grace", presets: [0, 5, 10, 15] },
] as const;

const COUNT_MODES = [
  { value: "from_start", label: "From shift start", help: "All minutes count once grace is passed." },
  { value: "after_grace", label: "After grace time", help: "Only minutes beyond the grace count." },
] as const;

export function ShiftGraceFields({ id, values, onChange }: Readonly<Props>) {
  const $ui = useAppUiText();
  return (
    <section className={`${cardClass} space-y-5`} aria-labelledby={`${id}-policy`}>
      <h2 id={`${id}-policy`} className={headingClass}>{$ui("Late hours and grace policy")}</h2>

      <div className="grid grid-cols-1 gap-5 2xl:grid-cols-2">
        {GRACE_FIELDS.map(({ key, label, presets }) => (
          <div key={key}>
            <label htmlFor={`${id}-${key}`} className={labelClass}>{$ui(label)}</label>
            <div role="group" aria-label={$ui(label)} className="flex flex-wrap items-center gap-2">
              <input
                id={`${id}-${key}`}
                type="number"
                min={0}
                max={1440}
                value={values[key]}
                onChange={(e) => onChange({ [key]: Math.min(1440, Math.max(0, Math.trunc(Number(e.target.value) || 0))) })}
                className={`${inputClass} !w-24`}
              />
              {presets.map((minutes) => {
                const selected = values[key] === minutes;
                return (
                  <button
                    key={minutes}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onChange({ [key]: minutes })}
                    className={`min-h-[44px] min-w-[44px] cursor-pointer rounded-[12px] border px-2.5 text-sm font-semibold ${selected
                      ? "border-[#2952D9] bg-[#2952D9] text-white"
                      : "border-[#D9DEE7] text-[#111827] hover:bg-[#F4F6F9] dark:border-border dark:text-foreground dark:hover:bg-muted"} ${focusRing}`}
                  >
                    {$ui("{{value0}}m", { value0: minutes })}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <fieldset>
        <legend className={labelClass}>{$ui("Count late minutes")}</legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {COUNT_MODES.map(({ value, label, help }) => (
            <label
              key={value}
              className={`flex cursor-pointer items-start gap-3 rounded-[12px] border p-4 ${values.lateCountMode === value
                ? "border-[#2952D9] ring-1 ring-[#2952D9]" : "border-[#D9DEE7] dark:border-border"}`}
            >
              <input
                type="radio"
                name={`${id}-count-mode`}
                value={value}
                checked={values.lateCountMode === value}
                onChange={() => onChange({ lateCountMode: value })}
                className={checkboxClass}
              />
              <span>
                <span className="block text-sm font-semibold text-[#111827] dark:text-foreground">{$ui(label)}</span>
                <span className={`block text-sm ${mutedClass}`}>{$ui(help)}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-wrap gap-x-6">
        <label className={checkboxLabelClass}>
          <input type="checkbox" className={checkboxClass} checked={values.deductLate} onChange={(e) => onChange({ deductLate: e.target.checked })} />
          {$ui("Deduct late arrival from hours")}
        </label>
        <label className={checkboxLabelClass}>
          <input type="checkbox" className={checkboxClass} checked={values.deductEarly} onChange={(e) => onChange({ deductEarly: e.target.checked })} />
          {$ui("Deduct early leave from hours")}
        </label>
      </div>
    </section>
  );
}

import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { SHIFT_COLORS, type ShiftFormValues } from "./shiftRules";
import { cardClass, checkboxClass, checkboxLabelClass, errorClass, focusRing, headingClass, inputClass, labelClass } from "./shiftStyles";

interface Props {
  id: string;
  values: ShiftFormValues;
  invalid: { code: boolean; name: boolean; color: boolean };
  onChange: (patch: Partial<ShiftFormValues>) => void;
}

export function ShiftInfoFields({ id, values, invalid, onChange }: Readonly<Props>) {
  const $ui = useAppUiText();
  const textFields = [
    { key: "code", label: "Shift code", placeholder: "e.g. FAI1", error: "Enter a shift code." },
    { key: "name", label: "Shift name", placeholder: "e.g. Office day shift", error: "Enter a shift name." },
  ] as const;

  return (
    <section className={`${cardClass} space-y-4`} aria-labelledby={`${id}-info`}>
      <h2 id={`${id}-info`} className={headingClass}>{$ui("Shift info")}</h2>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[2fr_3fr]">
        {textFields.map(({ key, label, placeholder, error }) => (
          <div key={key}>
            <label htmlFor={`${id}-${key}`} className={labelClass}>
              {$ui(label)} <span aria-hidden="true" className="text-[#B4182F]">*</span>
            </label>
            <input
              id={`${id}-${key}`}
              type="text"
              required
              aria-invalid={invalid[key]}
              aria-describedby={invalid[key] ? `${id}-${key}-error` : undefined}
              placeholder={$ui(placeholder)}
              value={values[key]}
              onChange={(e) => onChange({ [key]: e.target.value })}
              className={inputClass}
            />
            {invalid[key] && <p id={`${id}-${key}-error`} className={errorClass}>{$ui(error)}</p>}
          </div>
        ))}
      </div>

      <div>
        <label htmlFor={`${id}-color`} className={labelClass}>
          {$ui("Color")} <span aria-hidden="true" className="text-[#B4182F]">*</span>
        </label>
        <div className="flex flex-wrap items-center gap-2">
          {SHIFT_COLORS.map((swatch) => {
            const selected = values.color.toUpperCase() === swatch;
            return (
              <button
                key={swatch}
                type="button"
                aria-label={$ui("Use color {{value0}}", { value0: swatch })}
                aria-pressed={selected}
                onClick={() => onChange({ color: swatch })}
                className={`size-11 cursor-pointer rounded-[12px] border-2 p-1 ${selected ? "border-[#111827] dark:border-white" : "border-transparent"} ${focusRing}`}
              >
                <span className="block size-full rounded-[7px]" style={{ backgroundColor: swatch }} />
              </button>
            );
          })}
          <input
            id={`${id}-color`}
            type="text"
            maxLength={7}
            spellCheck={false}
            aria-label={$ui("Shift color hex value")}
            aria-invalid={invalid.color}
            aria-describedby={invalid.color ? `${id}-color-error` : undefined}
            value={values.color}
            onChange={(e) => onChange({ color: e.target.value.trim() })}
            className={`${inputClass} !w-32 font-mono uppercase`}
          />
        </div>
        {invalid.color && <p id={`${id}-color-error`} className={errorClass}>{$ui("Enter a 6-digit hex color, such as #2563EB.")}</p>}
      </div>

      <div className="flex flex-wrap gap-x-6">
        <label className={checkboxLabelClass}>
          <input type="checkbox" className={checkboxClass} checked={values.mustCheckIn} onChange={(e) => onChange({ mustCheckIn: e.target.checked })} />
          {$ui("Must mark check in")}
        </label>
        <label className={checkboxLabelClass}>
          <input type="checkbox" className={checkboxClass} checked={values.mustCheckOut} onChange={(e) => onChange({ mustCheckOut: e.target.checked })} />
          {$ui("Must mark check out")}
        </label>
      </div>
    </section>
  );
}

import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useEffect, useRef, memo } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/components/ui/popover";
import { DatePickerCalendar } from "./DatePickerCalendar";
import { getCurrentDmyDatePlaceholder } from "./datePlaceholders";

interface DatePickerDMYProps extends Pick<React.AriaAttributes, "aria-label" | "aria-invalid" | "aria-describedby"> {
  value?: string | null; // ISO YYYY-MM-DD or empty
  onChange: (isoValue: string) => void;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  min?: string;
  max?: string;
  id?: string;
  name?: string;
 
  ariaLabel?: string;
  prefillTodayOnFocus?: boolean;

  commitPrefillOnFocus?: boolean;
  autoAdvance?: boolean;
}

export const DatePickerDMY = memo(function DatePickerDMY({
  value,
  onChange,
  required = false,
  disabled = false,
  placeholder = getCurrentDmyDatePlaceholder(),
  className = "",
  min,
  max,
  id,
  name,
  ariaLabel,
  prefillTodayOnFocus = true,
  commitPrefillOnFocus = false,
  autoAdvance = true,
  ...ariaProps
}: Readonly<DatePickerDMYProps>) {
  const $ui = useAppUiText();
  // Convert YYYY-MM-DD -> DD/MM/YYYY for display
  const isoToDmy = (iso?: string | null): string => {
    if (!iso) return "";
    const parts = iso.split("T")[0].split("-");
    if (parts.length === 3) {
      return `${parts[2].padStart(2, "0")}/${parts[1].padStart(2, "0")}/${parts[0]}`;
    }
    return iso;
  };

  // Convert DD/MM/YYYY -> YYYY-MM-DD for state
  const dmyToIso = (dmy: string): string => {
    const clean = dmy.trim();
    const parts = clean.split("/");
    if (parts.length === 3) {
      const d = parts[0].padStart(2, "0");
      const m = parts[1].padStart(2, "0");
      const y = parts[2];
      if (y.length === 4 && Number(m) >= 1 && Number(m) <= 12 && Number(d) >= 1 && Number(d) <= 31) {
        return `${y}-${m}-${d}`;
      }
    }
    return "";
  };

  const [text, setText] = useState(() => isoToDmy(value));
  const [calendarOpen, setCalendarOpen] = useState(false);
  const textInputRef = useRef<HTMLInputElement>(null);
  const usingCurrentDateTemplateRef = useRef(false);

  useEffect(() => {
    const normalized = value ? value.split("T")[0] : "";
    const minIso = min ? min.split("T")[0] : "";
    const maxIso = max ? max.split("T")[0] : "";
    let validity = "";
    if (!disabled && normalized) {
      if (minIso && normalized < minIso) validity = `Value must be ${isoToDmy(minIso)} or later.`;
      else if (maxIso && normalized > maxIso) validity = `Value must be ${isoToDmy(maxIso)} or earlier.`;
    }
    textInputRef.current?.setCustomValidity(validity);
  }, [value, min, max, disabled]);

  useEffect(() => {
    setText(isoToDmy(value));
    if (value) usingCurrentDateTemplateRef.current = false;
  }, [value]);

  const selectDatePart = (input: HTMLInputElement) => {
    const caret = input.selectionStart ?? 0;
    const firstSlash = input.value.indexOf("/");
    const secondSlash = input.value.indexOf("/", firstSlash + 1);

    if (firstSlash < 0 || secondSlash < 0) return;
    if (caret <= firstSlash) {
      input.setSelectionRange(0, firstSlash);
    } else if (caret <= secondSlash) {
      input.setSelectionRange(firstSlash + 1, secondSlash);
    } else {
      input.setSelectionRange(secondSlash + 1, input.value.length);
    }
  };

  const handleTextFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    if (text || !prefillTodayOnFocus) return;

    const input = e.currentTarget;
    const editableDate = /^\d{2}\/\d{2}\/\d{4}$/.test(placeholder)
      ? placeholder
      : getCurrentDmyDatePlaceholder();
    setText(editableDate);

    if (commitPrefillOnFocus) {
      // One click selects today as a real value; the user still edits it segment by segment.
      usingCurrentDateTemplateRef.current = false;
      const iso = dmyToIso(editableDate);
      if (iso) onChange(iso);
    } else {
      usingCurrentDateTemplateRef.current = true;
    }

    requestAnimationFrame(() => {
      if (document.activeElement === input) input.setSelectionRange(0, 2);
    });
  };

  const handleTextClick = (e: React.MouseEvent<HTMLInputElement>) => {
    selectDatePart(e.currentTarget);
  };

  const handleTextKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!/^\d$/.test(e.key) || e.currentTarget.selectionStart !== e.currentTarget.selectionEnd) {
      return;
    }

    const input = e.currentTarget;
    const caret = input.selectionStart ?? 0;
    if (input.value[caret] !== "/") return;

    const previousSlash = input.value.lastIndexOf("/", caret - 1);
    if (caret - (previousSlash + 1) < 2) return;

    if (!autoAdvance) {
      e.preventDefault();
      return;
    }

    const nextStart = caret + 1;
    const nextSlash = input.value.indexOf("/", nextStart);
    input.setSelectionRange(nextStart, nextSlash < 0 ? input.value.length : nextSlash);
  };

  const handleTextBlur = () => {
    if (usingCurrentDateTemplateRef.current && !value) {
      usingCurrentDateTemplateRef.current = false;
      setText("");
      return;
    }

    if (text && !dmyToIso(text)) setText(isoToDmy(value));
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let raw = e.target.value.replace(/[^0-9/]/g, "");
    
    // Auto-insert slash when typing digits
    if (
      autoAdvance && (
      (raw.length === 2 && !raw.includes("/") && text.length < 2) ||
      (raw.length === 5 && raw.split("/").length === 2 && text.length < 5))
    ) {
      raw = `${raw}/`;
    }
    
    if (raw.length <= 10) {
      setText(raw);
      const iso = dmyToIso(raw);
      if (iso && raw.length === 10) {
        usingCurrentDateTemplateRef.current = false;
        onChange(iso);
      } else if (raw === "") {
        usingCurrentDateTemplateRef.current = false;
        onChange("");
      }
    }
  };

  const handleCalendarSelect = (isoVal: string) => {
    usingCurrentDateTemplateRef.current = false;
    onChange(isoVal);
    setText(isoToDmy(isoVal));
    setCalendarOpen(false);
  };

  return (
    <Popover open={calendarOpen} onOpenChange={(next) => !disabled && setCalendarOpen(next)}>
      <div className="relative inline-flex items-center w-full">
        <input
          {...ariaProps}
          ref={textInputRef}
          type="tel"
          inputMode="numeric"
          pattern="[0-9\/]*"
          id={id}
          name={name}
          required={required}
          disabled={disabled}
          aria-label={ariaLabel ? $ui(ariaLabel) : $ui("Choose date (DD/MM/YYYY)")}
          placeholder={$ui(placeholder)}
          value={text}
          onChange={handleTextChange}
          onFocus={handleTextFocus}
          onClick={handleTextClick}
          onKeyDown={handleTextKeyDown}
          onBlur={handleTextBlur}
          maxLength={10}
          className={
            className ||
            "w-full px-3 py-1.5 bg-card border border-input rounded text-xs text-foreground focus:outline-none focus:border-primary font-mono tracking-wider pr-8"
          }
        />

        <PopoverTrigger asChild>
          <button
            type="button"
            tabIndex={-1}
            disabled={disabled}
            aria-label={$ui("Choose date (DD/MM/YYYY)")}
            className="absolute right-2 text-muted-foreground hover:text-foreground dark:hover:text-slate-200 cursor-pointer p-0.5 transition-colors"
            title={$ui("Choose date (DD/MM/YYYY)")}
          >
            <i className="ri-calendar-line text-sm pointer-events-none" />
          </button>
        </PopoverTrigger>

        <PopoverContent
          align="end"
          sideOffset={6}
          className="z-[90] w-auto rounded-xl border border-border bg-card p-3.5 shadow-xl"
        >
          <DatePickerCalendar
            selectedIso={value}
            min={min}
            max={max}
            onSelect={handleCalendarSelect}
          />
        </PopoverContent>
      </div>
    </Popover>
  );
});

import React, { useEffect, useRef, useState } from "react";

type NativeInputProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "type" | "value" | "defaultValue" | "onChange" | "min" | "max" | "step"
>;

interface LeaveTypeNumberInputProps extends NativeInputProps {
  value: number | string | null | undefined;
  onCommit: (raw: string) => void;
  min?: number | string;
  max?: number | string;
  allowDecimal?: boolean;
}

function toText(value: LeaveTypeNumberInputProps["value"]): string {
  return value === null || value === undefined ? "" : String(value);
}

export const LeaveTypeNumberInput: React.FC<LeaveTypeNumberInputProps> = ({
  value,
  onCommit,
  min,
  max,
  allowDecimal = true,
  onBlur,
  onFocus,
  onKeyDown,
  ...rest
}) => {
  const [draft, setDraft] = useState(toText(value));
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) setDraft(toText(value));
  }, [value]);

  const pattern = allowDecimal ? /^\d*\.?\d*$/ : /^\d*$/;
  const lower = min === undefined ? -Infinity : Number(min);
  const upper = max === undefined ? Infinity : Number(max);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const next = event.target.value.replace(",", ".").trim();
    if (!pattern.test(next)) return;
    setDraft(next);
    const num = Number(next);
    if (next !== "" && next !== "." && Number.isFinite(num) && num >= lower && num <= upper) onCommit(next);
  };

  const commitDraft = () => {
    onCommit(draft);
    setDraft(toText(value));
  };

  return (
    <input
      {...rest}
      type="text"
      inputMode={allowDecimal ? "decimal" : "numeric"}
      autoComplete="off"
      value={draft}
      onChange={handleChange}
      onFocus={(event) => {
        focused.current = true;
        onFocus?.(event);
      }}
      onBlur={(event) => {
        focused.current = false;
        commitDraft();
        onBlur?.(event);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        onKeyDown?.(event);
      }}
    />
  );
};

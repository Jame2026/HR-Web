import { useState } from "react";
import { useUiText } from "@/hooks/useUiText";

interface Props {
  id: string; label: string; defaultValue: string;
  onChange: (value: string) => void;
}

/** Three visible fields, emitting the 24-hour time expected by the request API. */
export function RequestedPunchTimeInput({ id, label, defaultValue, onChange }: Readonly<Props>) {
  const $ui = useUiText();
  const [parts, setParts] = useState(() => {
    const [hour, minute] = defaultValue.split(":");
    const numericHour = Number(hour);
    return {
      hour: hour ? String(numericHour % 12 || 12).padStart(2, "0") : "",
      minute: minute || "",
      period: numericHour >= 12 ? "PM" : "AM",
    };
  });
  const update = (next: typeof parts) => {
    setParts(next);
    if (!/^(0?[1-9]|1[0-2])$/.test(next.hour) || !/^[0-5]?[0-9]$/.test(next.minute)) {
      onChange("");
      return;
    }
    const hour = Number(next.hour) % 12 + (next.period === "PM" ? 12 : 0);
    onChange(`${String(hour).padStart(2, "0")}:${next.minute.padStart(2, "0")}`);
  };
  const fieldClass = "h-10 w-12 sm:w-[60px] rounded border border-[#ccd2d8] bg-white px-2 text-center text-sm text-foreground focus:border-[#3498db] focus:outline-none focus:ring-2 focus:ring-sky-100";
  return (
    <div role="group" aria-label={$ui(label)} className="flex items-center gap-1.5">
      <input id={id} type="text" inputMode="numeric" required maxLength={2} pattern="(0?[1-9]|1[0-2])"
        aria-label={`${$ui(label)} — ${$ui("Hour")}`} placeholder="hh" value={parts.hour}
        onChange={(event) => update({ ...parts, hour: event.target.value })}
        onBlur={() => { if (parts.hour) update({ ...parts, hour: parts.hour.padStart(2, "0") }); }} className={fieldClass} />
      <span aria-hidden="true">:</span>
      <input type="text" inputMode="numeric" required maxLength={2} pattern="[0-5]?[0-9]"
        aria-label={`${$ui(label)} — ${$ui("Minute")}`} placeholder="mm" value={parts.minute}
        onChange={(event) => update({ ...parts, minute: event.target.value })}
        onBlur={() => { if (parts.minute) update({ ...parts, minute: parts.minute.padStart(2, "0") }); }} className={fieldClass} />
      <select aria-label={`${$ui(label)} — AM/PM`} value={parts.period}
        onChange={(event) => update({ ...parts, period: event.target.value })} className={`${fieldClass} !w-16 sm:!w-[72px] cursor-pointer`}>
        <option value="AM">AM</option><option value="PM">PM</option>
      </select>
    </div>
  );
}

import React, { useState, useEffect, useCallback } from "react";

interface TimeSegmentInputProps {
  value?: string;
  onChange?: (val: string) => void;
  defaultTime?: string;
  disabled?: boolean;
}

function parseVal(str?: string, defaultTime = "08:00 AM") {
  const raw = (str || defaultTime).trim();
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i.exec(raw);
  if (match) {
    let h = Number.parseInt(match[1], 10);
    let p = (match[3] || "AM").toUpperCase();
    if (h === 0) {
      h = 12;
      p = "AM";
    } else if (h > 12) {
      h = h - 12;
      p = "PM";
    }
    return {
      h: String(h).padStart(2, "0"),
      m: match[2].padStart(2, "0"),
      p: p as "AM" | "PM",
    };
  }
  return { h: "08", m: "00", p: "AM" as const };
}

export function TimeSegmentInput({
  value = "08:00 AM",
  onChange,
  defaultTime = "08:00 AM",
  disabled = false,
}: Readonly<TimeSegmentInputProps>) {
  const parsed = parseVal(value, defaultTime);
  const [hour, setHour] = useState(parsed.h);
  const [minute, setMinute] = useState(parsed.m);
  const [period, setPeriod] = useState<"AM" | "PM">(parsed.p);

  useEffect(() => {
    const p = parseVal(value, defaultTime);
    setHour(p.h);
    setMinute(p.m);
    setPeriod(p.p);
  }, [value, defaultTime]);

  const update = useCallback((h: string, m: string, p: "AM" | "PM") => {
    const formatted = `${h}:${m} ${p}`;
    onChange?.(formatted);
  }, [onChange]);

  const handleHourChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, "").slice(0, 2);
    setHour(raw);
    if (raw.length === 2) {
      const num = Math.min(12, Math.max(1, Number.parseInt(raw, 10) || 1));
      const formattedH = String(num).padStart(2, "0");
      setHour(formattedH);
      update(formattedH, minute, period);
    }
  };

  const handleHourBlur = () => {
    const num = Math.min(12, Math.max(1, Number.parseInt(hour, 10) || 8));
    const formattedH = String(num).padStart(2, "0");
    setHour(formattedH);
    update(formattedH, minute, period);
  };

  const handleMinuteChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, "").slice(0, 2);
    setMinute(raw);
    if (raw.length === 2) {
      const num = Math.min(59, Math.max(0, Number.parseInt(raw, 10) || 0));
      const formattedM = String(num).padStart(2, "0");
      setMinute(formattedM);
      update(hour, formattedM, period);
    }
  };

  const handleMinuteBlur = () => {
    const num = Math.min(59, Math.max(0, Number.parseInt(minute, 10) || 0));
    const formattedM = String(num).padStart(2, "0");
    setMinute(formattedM);
    update(hour, formattedM, period);
  };

  const handlePeriodChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const p = e.target.value as "AM" | "PM";
    setPeriod(p);
    update(hour, minute, p);
  };

  return (
    <div className="inline-flex items-center gap-1.5">
      <input
        type="text"
        aria-label="Hour"
        disabled={disabled}
        value={hour}
        onChange={handleHourChange}
        onBlur={handleHourBlur}
        maxLength={2}
        placeholder="08"
        className="w-12 h-9 text-center bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-md text-xs font-normal text-slate-800 dark:text-slate-100 focus:outline-none focus:border-sky-500 shadow-2xs"
      />
      <span className="text-slate-500 font-bold text-xs">:</span>
      <input
        type="text"
        aria-label="Minute"
        disabled={disabled}
        value={minute}
        onChange={handleMinuteChange}
        onBlur={handleMinuteBlur}
        maxLength={2}
        placeholder="00"
        className="w-12 h-9 text-center bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-md text-xs font-normal text-slate-800 dark:text-slate-100 focus:outline-none focus:border-sky-500 shadow-2xs"
      />
      <select
        aria-label="AM or PM"
        disabled={disabled}
        value={period}
        onChange={handlePeriodChange}
        className="h-9 px-2 text-center bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-md text-xs font-normal text-slate-800 dark:text-slate-100 focus:outline-none focus:border-sky-500 shadow-2xs cursor-pointer ml-1"
      >
        <option value="AM">AM</option>
        <option value="PM">PM</option>
      </select>
    </div>
  );
}

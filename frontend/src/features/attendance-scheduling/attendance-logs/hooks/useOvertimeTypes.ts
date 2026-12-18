import { useEffect, useState } from "react";
import { api } from "@/shared/lib/apiClient";
import type { OvertimeTypeEntry } from "../components/overtime/OvertimeTypeForm";
import { OVERTIME_TYPES } from "../types/overtimeTypes";

const codes = ["OT-STD", "OT-WKD", "OT-HOL", "OT-NGT", "OT-SPL"];
const defaults = OVERTIME_TYPES.map((name, index) => ({
  name, code: codes[index], rate: [1.5, 2, 2, 1.5, 1.5][index], remark: "",
}));

function parseTypes(value: string | null): OvertimeTypeEntry[] {
  if (!value) return defaults;
  const entries = JSON.parse(value);
  if (!Array.isArray(entries) || !entries.length || !entries.every(entry =>
    typeof entry?.name === "string" && entry.name.trim() && typeof entry.code === "string" &&
    Number.isFinite(entry.rate) && typeof entry.remark === "string"
  )) throw new Error("Invalid overtime types");
  return entries;
}

export function useOvertimeTypes(enabled = true) {
  const [types, setTypes] = useState<OvertimeTypeEntry[]>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]);
    const timer = setTimeout(async () => {
      try {
        const result = await api.get<{ value: string | null }>("/attendance/settings/overtime_types", { signal });
        if (!controller.signal.aborted) setTypes(parseTypes(result.value));
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [enabled]);
  return { types, setTypes, failed };
}

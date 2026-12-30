import { useUiText } from "@/hooks/useUiText";
import type { LocationType } from "../../api/types";

export const inputClass = "h-[46px] w-full min-w-0 rounded-[10px] border border-[#C3CADD] bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-[#2F57DA] disabled:opacity-60 aria-[invalid=true]:border-[#B3204F] dark:border-slate-700";
export const buttonClass = "inline-flex min-h-11 items-center justify-center gap-2 rounded-[11px] border border-[#C3CADD] px-4 text-sm font-semibold text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F57DA] disabled:opacity-60 dark:border-slate-700";
export const primaryButtonClass = `${buttonClass} !border-[#2F57DA] bg-[#2F57DA] !text-white`;

/** Large form dialog with a 44px close button. */
export const modalClass = "block w-[calc(100%-1rem)] max-w-[1000px] rounded-[22px] p-4 sm:p-6 [&>button:last-child]:flex [&>button:last-child]:h-11 [&>button:last-child]:w-11 [&>button:last-child]:items-center [&>button:last-child]:justify-center";

/** Links a control to its error message. */
export const describedBy = (id: string, error?: string) =>
  ({ id, "aria-invalid": !!error, "aria-describedby": error ? `${id}-error` : undefined });

export const LOCATION_LABELS: Record<LocationType, string> = { room: "Meeting room", online: "Online", offsite: "Off-site" };

export function useDurationText() {
  const $ui = useUiText();
  return (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    if (!minutes) return "";
    if (!hours) return $ui("{{value0}} min", { value0: rest });
    return rest ? $ui("{{value0}} h {{value1}} min", { value0: hours, value1: rest }) : $ui("{{value0}} h", { value0: hours });
  };
}

/** Holiday and Day Off keep a light bordered chip, with diagonal 6px corners. */
export const BORDERED_STATUS_CLASS: Record<string, string> = {
  "Holiday": "border border-violet-500 bg-violet-500 text-white dark:border-violet-400 dark:bg-violet-600",
  "Day Off": "border border-violet-800 bg-violet-800 text-white dark:border-violet-500 dark:bg-violet-900",
};

export const NOT_WORKING_CHIP_CLASS = "border border-black bg-black text-white dark:border-neutral-600 dark:bg-neutral-800";

export const STATUS_CHIP_CLASS = "inline-flex items-center rounded-bl-[6px] rounded-tr-[6px] px-2.5 py-1 text-xs font-medium";

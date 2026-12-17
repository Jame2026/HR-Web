import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import type { AttendanceRecord } from "../types";
import { LeaveRowBadge } from "./LeaveRowBadge";
import { MissionRowBadge } from "./MissionRowBadge";
import { useMissionDay } from "../services/attendanceMissionDays";
import type { AttendanceRowBadge } from "../utils/attendanceRowBadges";
import { BORDERED_STATUS_CLASS, STATUS_CHIP_CLASS } from "./attendanceStatusChipStyles";

type UiText = ReturnType<typeof useAppUiText>;

const MISSING_PUNCH_DETAIL_LINES: Record<string, string[]> = {
  "No Clock in / No Clock Out": ["No Clock in", "No Clock Out"],
  "No Clock in": ["No Clock in"],
  "No Clock Out": ["No Clock Out"],
};

const TIMING_CHIP_CLASS = "inline-flex h-5 w-11 shrink-0 items-center justify-center rounded-bl-[4px] rounded-tr-[4px] text-[11px] leading-none font-medium text-white";
const LATE_CHIP_COLOR = "bg-red-600";
const MISS_CHIP_COLOR = "bg-red-900 dark:bg-red-800";

const PLAIN_STATUS_TEXT_CLASS: Record<string, string> = {
  "Outside Checkout": "text-emerald-700 dark:text-emerald-400",
};

function TimingStatusChip({ chipLabel, chipColor, detailLines }: {
  readonly chipLabel: string;
  readonly chipColor: string;
  readonly detailLines: string[];
}) {
  return (
    <span className="inline-flex items-start gap-1 whitespace-nowrap font-normal text-foreground">
      <span className={`${TIMING_CHIP_CLASS} ${chipColor}`}>{chipLabel}</span>
      <span className="flex flex-col text-[13px] leading-5 font-medium tabular-nums">
        {detailLines.map((line, lineIndex) => (
          <span key={line}>{lineIndex === 0 ? ": " : ""}{line}</span>
        ))}
      </span>
    </span>
  );
}

/** Leave takes priority, then a mission that day; otherwise show attendance status badges. */
export function AttendanceStatusCell({
  leave, hasPunchDuringLeave, date, todayYMD, badges, $ui, employeeId,
}: {
  /** Set to show the employee's mission that day (from the attendance mission days). */
  readonly employeeId?: string;
  readonly leave: AttendanceRecord["leave"];
  readonly hasPunchDuringLeave: boolean;
  readonly date: string;
  readonly todayYMD: string;
  readonly badges: AttendanceRowBadge[];
  readonly $ui: UiText;
}) {
  const mission = useMissionDay(employeeId, date);
  if (leave) return <LeaveRowBadge leave={leave} hasPunchDuringLeave={hasPunchDuringLeave} />;
  if (mission) return <MissionRowBadge mission={mission} />;
  if (date <= todayYMD && badges.length > 0) {
    return (
      <>
        {badges.map((b) => {
          const timingLabel = /^(Late|Early):\s*(.*)$/.exec(b.label);
          if (timingLabel) {
            return (
              <TimingStatusChip
                key={b.label}
                chipLabel={$ui(timingLabel[1]).toUpperCase()}
                chipColor={LATE_CHIP_COLOR}
                detailLines={[$ui(timingLabel[2])]}
              />
            );
          }
          const missingPunchLines = MISSING_PUNCH_DETAIL_LINES[b.label];
          if (missingPunchLines) {
            return (
              <TimingStatusChip
                key={b.label}
                chipLabel={$ui("Miss").toUpperCase()}
                chipColor={MISS_CHIP_COLOR}
                detailLines={missingPunchLines.map((line, lineIndex) => {
                  const isLastLine = lineIndex === missingPunchLines.length - 1;
                  return isLastLine ? $ui(line) : `${$ui(line)} /`;
                })}
              />
            );
          }
          const plainTextClass = PLAIN_STATUS_TEXT_CLASS[b.label];
          if (plainTextClass) {
            return <span key={b.label} className={`text-xs font-medium ${plainTextClass}`}>{$ui(b.label)}</span>;
          }
          const borderedClass = BORDERED_STATUS_CLASS[b.label];
          if (borderedClass) {
            return (
              <span
                key={b.label}
                className={`${STATUS_CHIP_CLASS} ${borderedClass}`}
              >
                {$ui(b.label)}
              </span>
            );
          }
          return <StatusBadge key={b.label} status={b.status} label={$ui(b.label)} size="sm" className="[&>span:first-child]:hidden" />;
        })}
      </>
    );
  }
  return <span className="text-muted-foreground/50 font-mono text-xs select-none">—</span>;
}

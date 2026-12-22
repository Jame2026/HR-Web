import { columnStyle } from "./recordAppearance";
import { badgeStyle, useStatusPreferences, resolveBadgeStatus, MISSING_PUNCH_DETAIL_LINES } from "./attendanceStatusPreferences";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import type { AttendanceRecord } from "../types";
import { LeaveRowBadge } from "./LeaveRowBadge";
import { MissionRowBadge } from "./MissionRowBadge";
import { useMissionDay } from "../services/attendanceMissionDays";
import type { AttendanceRowBadge } from "../utils/attendanceRowBadges";
import { BORDERED_STATUS_CLASS, STATUS_CHIP_CLASS } from "./attendanceStatusChipStyles";

type UiText = ReturnType<typeof useAppUiText>;

const TIMING_CHIP_CLASS = "inline-flex h-5 min-w-11 px-1.5 shrink-0 items-center justify-center rounded-bl-[4px] rounded-tr-[4px] text-[11px] leading-none font-medium text-white";
const LATE_CHIP_COLOR = "bg-red-600";
const MISS_CHIP_COLOR = "bg-red-900 dark:bg-red-800";

const PLAIN_STATUS_TEXT_CLASS: Record<string, string> = {
  "Outside Checkout": "text-emerald-700 dark:text-emerald-400",
};

type TimingStatus = "Late" | "Early" | "Miss";

function TimingStatusChip({ status, detailLines, $ui }: Readonly<{
  status: TimingStatus;
  detailLines: string[];
  $ui: UiText;
}>) {
  const preferences = useStatusPreferences();
  const chipColor = status === "Miss" ? MISS_CHIP_COLOR : LATE_CHIP_COLOR;
  return (
    <span className="inline-flex flex-wrap items-center gap-1 max-w-full font-normal text-foreground">
      <span style={badgeStyle(preferences[status])} className={`${TIMING_CHIP_CLASS} ${chipColor}`}>
        {preferences.labels?.[status] ?? $ui(status).toUpperCase()}
      </span>
      <span style={columnStyle(preferences.columns?.Status)} className="flex flex-col text-[11px] xl:text-[12px] leading-4 font-medium tabular-nums min-w-0">
        {detailLines.map((line, index) => (
          <span key={line}>{index === 0 ? ": " : ""}{$ui(line)}{index < detailLines.length - 1 && " /"}</span>
        ))}
      </span>
    </span>
  );
}

function RecordBadge({ badge, $ui }: Readonly<{ badge: AttendanceRowBadge; $ui: UiText }>) {
  const preferences = useStatusPreferences();
  const { label } = badge;
  const separator = label.indexOf(":");
  const timing = label.slice(0, separator);
  if (separator >= 0 && (timing === "Late" || timing === "Early")) {
    return <TimingStatusChip status={timing} detailLines={[label.slice(separator + 1).trimStart()]} $ui={$ui} />;
  }

  const missing = MISSING_PUNCH_DETAIL_LINES[label];
  if (missing) return <TimingStatusChip status="Miss" detailLines={missing} $ui={$ui} />;

  const status = resolveBadgeStatus(label);
  const displayText = (status && preferences.labels?.[status]) ?? $ui(label);
  if (status && Object.hasOwn(preferences, status)) {
    return (
      <span style={badgeStyle(preferences[status])} className="inline-flex min-h-5 items-center text-xs font-medium">
        {displayText}
      </span>
    );
  }
  if (PLAIN_STATUS_TEXT_CLASS[label]) {
    return <span style={columnStyle(preferences.columns?.Status)} className={`text-xs font-medium ${PLAIN_STATUS_TEXT_CLASS[label]}`}>{displayText}</span>;
  }
  if (BORDERED_STATUS_CLASS[label]) {
    return <span className={`${STATUS_CHIP_CLASS} ${BORDERED_STATUS_CLASS[label]}`}>{displayText}</span>;
  }
  return <StatusBadge status={badge.status} label={displayText} size="sm" className="[&>span:first-child]:hidden" />;
}

export function AttendanceStatusCell({
  leave, hasPunchDuringLeave, date, todayYMD, badges, $ui, employeeId,
}: Readonly<{
  employeeId?: string;
  leave: AttendanceRecord["leave"];
  hasPunchDuringLeave: boolean;
  date: string;
  todayYMD: string;
  badges: AttendanceRowBadge[];
  $ui: UiText;
}>) {
  const mission = useMissionDay(employeeId, date);
  if (leave) return <LeaveRowBadge leave={leave} hasPunchDuringLeave={hasPunchDuringLeave} />;
  if (mission) return <MissionRowBadge mission={mission} />;
  if (date <= todayYMD && badges.length) {
    return <>{badges.map(badge => <RecordBadge key={badge.label} badge={badge} $ui={$ui} />)}</>;
  }
  return <span className="text-muted-foreground/50 font-mono text-xs select-none">—</span>;
}

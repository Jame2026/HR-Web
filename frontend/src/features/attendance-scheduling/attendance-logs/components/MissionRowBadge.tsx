import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { MissionDayEntry } from "../services/attendanceMissionDays";

/**
 * The mission an employee is on that day, as in the Status column of the old attendance report:
 * an orange tag with the mission type code (solid when approved, dashed while waiting) and the subject.
 */
export function MissionRowBadge({ mission }: { mission: MissionDayEntry }) {
  const $ui = useAppUiText();
  const approved = mission.status === "approved";
  const time = mission.fromTime && mission.toTime && mission.missionFor !== "daily" ? ` (${mission.fromTime} - ${mission.toTime})` : "";
  // Hover shows the full subject (the cell truncates it), then the mission type and whether it is approved.
  const tooltip = [
    `${mission.title}${time}`,
    `${mission.typeName} · ${approved ? $ui("Approved") : $ui("Waiting for approval")}`,
  ].join("\n");
  return (
    <span className="inline-flex max-w-full items-start gap-1 font-normal text-foreground" title={tooltip}>
      <span
        className={`inline-flex h-5 min-w-11 shrink-0 items-center justify-center rounded-bl-[4px] rounded-tr-[4px] px-1.5 text-[11px] leading-none font-normal ${
          approved ? "bg-orange-500 text-white" : "border border-dashed border-orange-500 bg-orange-50 text-orange-600 dark:bg-orange-950/40"
        }`}
      >
        {mission.typeCode}
      </span>
      <span className="line-clamp-2 w-[120px] whitespace-normal break-words text-[13px] leading-5 font-normal">: {mission.title}{time}</span>
    </span>
  );
}

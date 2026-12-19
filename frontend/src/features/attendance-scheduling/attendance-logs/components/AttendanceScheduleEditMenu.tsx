import { useStatusPreferences } from "./attendanceStatusPreferences";
import type { ScheduleAction } from "./recordVisibility";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { useContext, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useUiText } from "@/hooks/useUiText";
import type { AvailableShiftItem } from "../../monthly-schedule/types";
import { ShiftCatalog } from "./shifts-manager/useShiftsManager";
import { useScheduleFlyout } from "./useScheduleFlyout";

type Mode = "self" | "for_employee";
interface Props {
  position: { x: number; y: number };
  availableShifts: AvailableShiftItem[];
  onClose: () => void;
  onViewAttendanceLog?: () => void;
  onCreateLeave: (mode: Mode) => void;
  onCreateMission: (mode: Mode) => void;
  onOvertime?: () => void;
  canEditSchedule: boolean;
  onSelectShift: (id: string) => void;
  onSetDayOff: () => void;
  onClearAssignment: () => void;
}

const panel = "z-[1000] max-h-[var(--radix-dropdown-menu-content-available-height)] max-w-[calc(100vw-16px)] overflow-y-auto overscroll-contain rounded-xl border border-border bg-card p-1 text-xs text-card-foreground shadow-xl";
const row = "flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2.5 outline-none data-[highlighted]:bg-muted data-[state=open]:bg-muted";

function ShiftOptions({ availableShifts, onSelectShift }: Readonly<Pick<Props, "availableShifts" | "onSelectShift">>) {
  const ui = useUiText();
  const source = useContext(ShiftCatalog);
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const matches = availableShifts.filter(shift => shift.label.toLowerCase().includes(term));
  if (source?.loading) return <div role="status" aria-label={ui("Loading...")} className="m-2 h-20 animate-pulse rounded-lg bg-muted" />;
  if (source?.failed) return <Menu.Item className={row} onSelect={event => {
    event.preventDefault();
    source.reloadShifts();
  }}>{ui("Failed to load shifts")} - {ui("Retry")}</Menu.Item>;

  return <>
    {availableShifts.length > 0 && <input
      type="search" aria-label={ui("Search")} placeholder={ui("Search shift code or name...")}
      className="sticky top-0 z-10 w-full rounded-lg border border-border bg-card p-2 text-foreground"
      value={query} onChange={event => setQuery(event.target.value)}
      onKeyDown={event => {
        if (event.key === "ArrowDown" || event.key === "Enter") {
          event.preventDefault();
          event.currentTarget.parentElement?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
        }
        if (event.key !== "Escape" && event.key !== "Tab") event.stopPropagation();
      }}
    />}
    {matches.length === 0 && <p role="status" className="p-3">{ui("No shifts found")}</p>}
    {matches.map(shift => <Menu.Item key={shift.id} className={row} onSelect={() => onSelectShift(shift.id)}>
      <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: shift.color }} />
      <span className="min-w-0 break-words">
        <strong>{shift.code} - {shift.templateNames || shift.timeDisplay}</strong>
        <span className="block text-muted-foreground">{shift.templateNames ? shift.timeDisplay : shift.name}</span>
      </span>
    </Menu.Item>)}
  </>;
}

export function AttendanceScheduleEditMenu(props: Readonly<Props>) {
  const ui = useUiText();
  const { hiddenActions } = useStatusPreferences();
  const flyout = useScheduleFlyout(props.position, props.onClose);
  function category(label: ScheduleAction, icon: string, children: ReactNode) {
    if (hiddenActions?.includes(label)) return null;
    return <Menu.Sub {...flyout.submenu(label)}>
      <Menu.SubTrigger className={row}
        onPointerEnter={event => { if (event.pointerType === "mouse") flyout.hover(label); }}
        onPointerMove={event => event.preventDefault()}
        onPointerLeave={() => flyout.hover("")}
        onFocus={event => {
        if (event.currentTarget.matches(":focus-visible")) flyout.focus(label);
      }}>
        <i className={icon} />{ui(label)}<i className="ri-arrow-right-s-line ml-auto text-base" />
      </Menu.SubTrigger>
      <Menu.Portal>
        <Menu.SubContent data-schedule-panel="" onPointerEnter={flyout.cancel} onPointerLeave={() => flyout.hover("")} collisionPadding={8} sideOffset={4}
          className={panel + (label === "Shift" ? " w-72" : " w-60")}
          onKeyDown={event => {
            if (label === "Shift" && event.key === "ArrowUp" && event.target === event.currentTarget.querySelector('[role="menuitem"]')) {
              event.preventDefault();
              event.currentTarget.querySelector("input")?.focus();
            }
          }}>
          {children}
        </Menu.SubContent>
      </Menu.Portal>
    </Menu.Sub>;
  }

  return createPortal(
    <Menu.Root open modal={false} onOpenChange={open => { if (!open) props.onClose(); }}>
      <Menu.Trigger aria-hidden tabIndex={-1} className="pointer-events-none fixed size-px opacity-0" style={flyout.anchor} />
      <Menu.Portal>
        <Menu.Content data-schedule-panel="" align="start" collisionPadding={8} className={panel + " w-52"}>
          {props.onViewAttendanceLog && <Menu.Item className={row} onSelect={props.onViewAttendanceLog}>
            <i className="ri-eye-line" />{ui("View Attendance Log")}
          </Menu.Item>}
          {props.canEditSchedule && category("Shift", "ri-time-line",
            <ShiftOptions availableShifts={props.availableShifts} onSelectShift={props.onSelectShift} />)}
          {props.canEditSchedule && category("Day Off", "ri-calendar-close-line", <>
            <Menu.Item className={row} onSelect={props.onSetDayOff}>{ui("OFF - Day Off")}</Menu.Item>
            <Menu.Item className={row} onSelect={props.onClearAssignment}>{ui("Clear Assignment")}</Menu.Item>
          </>)}
          {category("Leave", "ri-calendar-event-line", <>
            <Menu.Item className={row} onSelect={() => props.onCreateLeave("self")}>{ui("Create Leave")}</Menu.Item>
            <Menu.Item className={row} onSelect={() => props.onCreateLeave("for_employee")}>{ui("Create Leave Request for...")}</Menu.Item>
          </>)}
          {category("Mission", "ri-flight-takeoff-line", <>
            <Menu.Item className={row} onSelect={() => props.onCreateMission("self")}>{ui("Create Mission")}</Menu.Item>
            <Menu.Item className={row} onSelect={() => props.onCreateMission("for_employee")}>{ui("Create Mission Request for...")}</Menu.Item>
          </>)}
          {props.onOvertime && category("Overtime", "ri-timer-line",
            <Menu.Item className={row} onSelect={props.onOvertime}>{ui("Create Overtime Request For")}</Menu.Item>)}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>, document.body);
}

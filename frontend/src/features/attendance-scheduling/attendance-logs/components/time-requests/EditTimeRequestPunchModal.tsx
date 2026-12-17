import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";
import { useUiText } from "@/hooks/useUiText";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import type { Employee, WorkLocation } from "../../types";
import { getDefaultLogSiteId, isRequestedPunchEnabled, type TimeRequestRowItem } from "./timeRequestViewUtils";
import { RequestedPunchTimeInput } from "./RequestedPunchTimeInput";

interface Props {
  row: TimeRequestRowItem; employee: Employee | null; workLocations: WorkLocation[];
  onSave: (row: TimeRequestRowItem) => Promise<void>; onClose: () => void;
}

const inputClass = "h-10 w-full min-w-0 rounded border border-[#ccd2d8] bg-white px-3 text-sm text-foreground focus:border-[#3498db] focus:outline-none focus:ring-2 focus:ring-sky-100 disabled:bg-slate-100";
const MIN_SAVING_DISPLAY_MS = 350;

/** Edit the unsaved day's requested punches; the outer request remains unsubmitted. */
export function EditTimeRequestPunchModal({ row, employee, workLocations, onSave, onClose }: Readonly<Props>) {
  const $ui = useUiText();
  const id = useId();
  const [draft, setDraft] = useState(row);
  const [enabledIn, setEnabledIn] = useState(() => isRequestedPunchEnabled(row, "in"));
  const [enabledOut, setEnabledOut] = useState(() => isRequestedPunchEnabled(row, "out"));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const dialogRef = useRef<HTMLDivElement>(null);
  const savingRef = useRef(false);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const originalSite = draft.date === row.date ? row.originalWorkLocationId : undefined;
  const allowedSites = workLocations.filter(site =>
    site.branch_id === employee?.branch_id || site.id === employee?.default_work_location_id || site.id === originalSite
  );
  const draftSite = draft.workLocationId;
  const canKeepDraftSite = draftSite === "" || (draftSite && (
    draftSite === originalSite || draftSite === employee?.default_work_location_id ||
    allowedSites.some(site => site.id === draftSite)
  ));
  const workLocationId = canKeepDraftSite ? draftSite : originalSite ?? getDefaultLogSiteId(employee, allowedSites);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); if (!savingRef.current) closeRef.current(); }
      if (event.key !== "Tab") return;
      const nodes = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled):not([tabindex="-1"]), input:not(:disabled):not([tabindex="-1"]), select:not(:disabled), textarea:not(:disabled)') || []);
      const first = nodes[0]; const last = nodes[nodes.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || document.activeElement === dialogRef.current)) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener("keydown", onKey, true);
    return () => { document.removeEventListener("keydown", onKey, true); previous?.focus(); };
  }, []);
  const setField = <K extends keyof TimeRequestRowItem>(key: K, value: TimeRequestRowItem[K]) => setDraft((previous) => ({ ...previous, [key]: value }));
  const togglePunch = (direction: "in" | "out", enabled: boolean) => {
    (direction === "in" ? setEnabledIn : setEnabledOut)(enabled);
    if (!enabled) return;
    const key = direction === "in" ? "newClockIn" : "newClockOut";
    const schedule = draft.resolvedSchedule;
    const suggested = schedule && !schedule.isOff ? (direction === "in" ? schedule.startTime : schedule.endTime) : "";
    if (!draft[key] && suggested) setField(key, suggested.slice(0, 5));
  };
  return createPortal(
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-black/50 px-4 pb-8 pt-[6dvh]" onClick={(event) => event.stopPropagation()}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={`${id}-title`} tabIndex={-1} className="mx-auto w-full max-w-[1080px] rounded-lg border border-border bg-white text-sm text-[#555] shadow-2xl outline-none">
        <form onSubmit={async (event) => {
          event.preventDefault(); event.stopPropagation();
          if (savingRef.current) return;
          if (!enabledIn && !enabledOut) { setError($ui("Select at least one punch.")); return; }
          setError(""); setSaving(true); savingRef.current = true;
          try {
            await Promise.all([
              onSave({
                ...draft,
                workLocationId,
                clockInEnabled: enabledIn,
                clockOutEnabled: enabledOut,
                newClockIn: enabledIn ? draft.newClockIn : "",
                newClockOut: enabledOut ? draft.newClockOut : "",
              }),
              new Promise<void>((resolve) => window.setTimeout(resolve, MIN_SAVING_DISPLAY_MS)),
            ]);
            onClose();
          } catch (cause) {
            setError(cause instanceof Error ? cause.message : $ui("Failed to save changes."));
          } finally { setSaving(false); savingRef.current = false; }
        }}>
          <div className="flex items-center justify-between border-b border-[#ededed] px-6 py-5">
            <h2 id={`${id}-title`} className="font-bold uppercase text-[#579dc6]">{$ui("Attendance Logs")}</h2>
            <button type="button" disabled={saving} onClick={onClose} aria-label={$ui("Close")} className="flex h-8 w-8 items-center justify-center rounded hover:bg-slate-100"><i className="ri-close-line text-xl" aria-hidden="true" /></button>
          </div>
          <fieldset disabled={saving} className="space-y-6 px-6 py-6 sm:px-8">
            <section aria-labelledby={`${id}-employee`}>
              <h3 id={`${id}-employee`} className="mb-4 uppercase text-[#579dc6]">{$ui("Employee Info")}</h3>
              <div className="grid max-w-lg grid-cols-[120px_minmax(0,1fr)] items-center gap-x-5 gap-y-4 sm:grid-cols-[180px_minmax(0,1fr)]">
                <label htmlFor={`${id}-name`} className="text-right">{$ui("Employee Name")} <span className="text-rose-500">*</span></label>
                <input id={`${id}-name`} readOnly value={formatKhmerFullName(employee)} className={`${inputClass} !bg-slate-100`} />
                <label htmlFor={`${id}-code`} className="text-right">{$ui("Employee Code")} <span className="text-rose-500">*</span></label>
                <input id={`${id}-code`} readOnly value={employee?.employee_code || "—"} className={`${inputClass} !bg-slate-100`} />
              </div>
            </section>
            <section aria-labelledby={`${id}-logs`}>
              <h3 id={`${id}-logs`} className="mb-4 uppercase text-[#579dc6]">{$ui("Attendance Log Info")}</h3>
              <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
                {(["in", "out"] as const).map((direction) => {
                  const isIn = direction === "in";
                  const enabled = isIn ? enabledIn : enabledOut;
                  const label = isIn ? "Clock In" : "Clock Out";
                  const timeKey = isIn ? "newClockIn" : "newClockOut";
                  const remarkKey = isIn ? "clockInRemark" : "clockOutRemark";
                  const prefix = `${id}-${direction}`;
                  return <div key={direction}>
                    <label className="mb-3 flex cursor-pointer items-center gap-3 border-b border-[#ededed] pb-4">
                      <input type="checkbox" checked={enabled} onChange={(event) => togglePunch(direction, event.target.checked)} className="h-4 w-4 accent-[#3498db]" />
                      {$ui(label)}
                    </label>
                    {enabled && <div className="grid grid-cols-[90px_minmax(0,1fr)] items-center gap-x-4 gap-y-4 sm:grid-cols-[130px_minmax(0,1fr)]">
                      <label htmlFor={`${prefix}-site`} className="text-right">{$ui("Log Site")}</label>
                      <select id={`${prefix}-site`} value={workLocationId} onChange={(event) => setField("workLocationId", event.target.value)} className={inputClass}>
                        <option value="">{$ui("Default")}</option>
                        {workLocationId && !allowedSites.some((site) => site.id === workLocationId) && <option value={workLocationId}>{employee?.site || workLocationId}</option>}
                        {allowedSites.map((site) => <option key={site.id} value={site.id}>{site.name}</option>)}
                      </select>
                      <label htmlFor={`${prefix}-date`} className="text-right">{$ui("Date")} <span className="text-rose-500">*</span></label>
                      <DatePickerDMY id={`${prefix}-date`} value={draft.date} required onChange={(value) => setField("date", value)} className={`${inputClass} pr-9`} />
                      <label htmlFor={`${prefix}-time`} className="text-right">{$ui(label)} <span className="text-rose-500">*</span></label>
                      <RequestedPunchTimeInput id={`${prefix}-time`} label={label} defaultValue={draft[timeKey]} onChange={(value) => setField(timeKey, value)} />
                      <label htmlFor={`${prefix}-remark`} className="self-start pt-2 text-right">{$ui("Remark")}</label>
                      <textarea id={`${prefix}-remark`} value={draft[remarkKey] || ""} onChange={(event) => setField(remarkKey, event.target.value)} placeholder={$ui("Remark")} rows={3} maxLength={1500} className="w-full min-w-0 rounded border border-[#ccd2d8] px-3 py-2 focus:border-[#3498db] focus:outline-none" />
                    </div>}
                  </div>;
                })}
              </div>
            </section>
            {error && <p role="alert" className="text-rose-600">{error}</p>}
          </fieldset>
          <div className="flex justify-end gap-2 border-t border-[#ededed] px-6 py-4">
            <button
              type="submit"
              disabled={saving}
              aria-busy={saving}
              className="flex items-center gap-2 rounded bg-[#3498db] px-4 py-2 text-white hover:bg-[#2988c9] disabled:opacity-50"
            >
              {saving
                ? <span aria-hidden="true" className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />
                : <i className="ri-save-line" aria-hidden="true" />}
              {$ui(saving ? "Saving..." : "Save")}
            </button>
            <button type="button" disabled={saving} onClick={onClose} className="flex items-center gap-2 rounded border border-[#ccc] px-4 py-2 hover:bg-slate-50"><i className="ri-close-line" aria-hidden="true" />{$ui("Discard")}</button>
          </div>
        </form>
      </div>
    </div>, document.body,
  );
}

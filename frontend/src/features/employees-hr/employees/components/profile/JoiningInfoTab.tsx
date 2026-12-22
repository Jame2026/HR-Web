import { memo, useEffect, useRef, useState } from "react";
import type { Employee, ReportEntry } from "../../types";
import { JoiningMainInfoSection } from "./joining/JoiningMainInfoSection";
import { JoiningAssetAndAccountSection } from "./joining/JoiningAssetAndAccountSection";
import { EmployeeMovementAttachmentSection } from "../overview/movements/EmployeeMovementAttachmentSection";
import { fetchMovementsByEmployeeId } from "@/features/employees-hr/status-changes/services/movementService";
import { currentMovementId } from "../overview/movements/movementDisplayUtils";

interface JoiningInfoTabProps {
  employee: Employee;
  manager?: ReportEntry | null;
}

const MAX_SNAPSHOT_CACHE = 50;
const snapshotCache = new Map<string, Record<string, any> | null>();

function setCachedSnapshot(key: string, value: Record<string, any> | null) {
  if (snapshotCache.has(key)) snapshotCache.delete(key);
  snapshotCache.set(key, value);
  if (snapshotCache.size > MAX_SNAPSHOT_CACHE) {
    const oldest = snapshotCache.keys().next().value;
    if (oldest !== undefined) snapshotCache.delete(oldest);
  }
}

function invalidateEmployeeSnapshots(employeeId: string) {
  const prefix = `${employeeId}::`;
  for (const key of snapshotCache.keys()) {
    if (key.startsWith(prefix)) snapshotCache.delete(key);
  }
}

function JoiningInfoSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading joining info">
      <div className="space-y-3">
        <div className="h-4 w-28 rounded bg-muted" />
        <div className="space-y-2.5">
          {Array.from({ length: 10 }, (_, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-y-1 gap-x-4 items-center">
              <div className="sm:col-span-3 h-3.5 w-24 rounded bg-muted" />
              <div className="sm:col-span-9 h-3.5 w-44 max-w-full rounded bg-muted/70" />
            </div>
          ))}
        </div>
      </div>
      <div className="space-y-3 pt-4 border-t border-border">
        <div className="h-4 w-32 rounded bg-muted" />
        <div className="space-y-2.5">
          {Array.from({ length: 5 }, (_, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-y-1 gap-x-4 items-center">
              <div className="sm:col-span-3 h-3.5 w-28 rounded bg-muted" />
              <div className="sm:col-span-9 h-3.5 w-36 max-w-full rounded bg-muted/70" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export const JoiningInfoTab = memo(function JoiningInfoTab({
  employee,
  manager,
}: JoiningInfoTabProps) {
  // Joining fields in the signature refresh the snapshot after the employee row or the Join
  // record is corrected; the movement event covers edits made from another screen.
  const joiningSignature = [
    employee.join_date, employee.division, employee.department, employee.position,
    employee.employment_type, employee.contract_type, employee.contract_effective_date,
  ].join("|");
  const cacheKey = `${employee.id}::${joiningSignature}`;

  // Joining Info follows only the latest applied change status effective by the Cambodia business
  // date. Future and older history stay on Change Status; the original Join record stays frozen.
  const [snapshotState, setSnapshotState] = useState<{
    key: string;
    value: Record<string, any> | null;
    loaded: boolean;
  }>(() => {
    const hasCached = snapshotCache.has(cacheKey);
    return {
      key: cacheKey,
      value: hasCached ? (snapshotCache.get(cacheKey) ?? null) : null,
      loaded: hasCached,
    };
  });
  const requestSeqRef = useRef(0);

  useEffect(() => {
    if (!employee.id) return;
    let active = true;

    const load = (force: boolean) => {
      if (!force && snapshotCache.has(cacheKey)) {
        const cached = snapshotCache.get(cacheKey) ?? null;
        setSnapshotState({ key: cacheKey, value: cached, loaded: true });
        return;
      }
      const reqId = ++requestSeqRef.current;
      if (!snapshotCache.has(cacheKey)) {
        setSnapshotState((prev) =>
          prev.key === cacheKey && prev.loaded ? prev : { key: cacheKey, value: null, loaded: false }
        );
      }
      fetchMovementsByEmployeeId(employee.id)
        .then((records) => {
          if (!active || reqId !== requestSeqRef.current) return;
          const isJoin = (record: { title?: string | null }) => (record.title ?? "").trim().toLowerCase() === "join";
          const currentId = currentMovementId(records.filter((record) => !isJoin(record)));
          // With no current-date-eligible change status, the original Join record still describes
          // the employee. The employee row itself is the last resort.
          const source = records.find((record) => record.id === currentId) ?? records.find(isJoin);
          const raw = source?.new_values;
          const resolved = raw && typeof raw === "object" ? raw : null;
          setCachedSnapshot(cacheKey, resolved);
          setSnapshotState({ key: cacheKey, value: resolved, loaded: true });
        })
        .catch(() => {
          if (!active || reqId !== requestSeqRef.current) return;
          setSnapshotState((prev) =>
            prev.key === cacheKey && prev.loaded
              ? prev
              : { key: cacheKey, value: null, loaded: true }
          );
        });
    };

    load(false);
    const onSaved = (event: Event) => {
      const employeeId = (event as CustomEvent).detail?.employee_id;
      if (!employeeId || employeeId === employee.id) {
        invalidateEmployeeSnapshots(employee.id);
        load(true);
      }
    };
    window.addEventListener("employee-movement-created", onSaved);
    return () => {
      active = false;
      window.removeEventListener("employee-movement-created", onSaved);
    };
  }, [employee.id, cacheKey]);

  const isReady = snapshotState.key === cacheKey && snapshotState.loaded;
  const joiningSnapshot = isReady ? snapshotState.value : null;

  return (
    <div className="bg-white border border-border rounded-sm sm:rounded-md p-5 sm:p-6 shadow-xs space-y-6">
      {/* 1. Joining Info & Contract Info */}
      {isReady ? (
        <JoiningMainInfoSection employee={employee} manager={manager} joiningSnapshot={joiningSnapshot} />
      ) : (
        <JoiningInfoSkeleton />
      )}

      {/* 2. Asset Info Table & Account User Info */}
      <JoiningAssetAndAccountSection employee={employee} />

      {/* 3. Attachment Info */}
      <EmployeeMovementAttachmentSection employee={employee} categoryKey="joining" />
    </div>
  );
});

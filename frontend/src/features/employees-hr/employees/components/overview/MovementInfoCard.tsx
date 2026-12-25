import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useEffect, useMemo, useRef } from "react";
import type { Employee } from "../../types";
import { fetchMovementsByEmployeeId } from "@/features/employees-hr/status-changes/services/movementService";
import type { EmployeeMovement } from "@/features/employees-hr/status-changes/types";
import { EmployeeMovementCard } from "./movements/EmployeeMovementCard";
import { EmployeeMovementAttachmentSection } from "./movements/EmployeeMovementAttachmentSection";
import { fetchExitMovements, isExitMovement, withLatestStatusOnExits } from "./movements/exitMovements";
import { currentMovementId, withOriginalJoin } from "./movements/movementDisplayUtils";

interface MovementInfoCardProps {
  employee: Employee;
}

export const MovementInfoCard: React.FC<MovementInfoCardProps> = ({ employee }) => {
  const $ui = useAppUiText();
  const [movements, setMovements] = useState<EmployeeMovement[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [privacyHidden, setPrivacyHidden] = useState<boolean>(false);
  const [visibleCount, setVisibleCount] = useState<number>(5);

  const employeeRef = useRef(employee);
  const refreshRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    let active = true;
    let running = false;
    let queued = false;
    let exits: EmployeeMovement[] = [];
    let debounce: ReturnType<typeof setTimeout> | undefined;
    const employeeId = employee.id;
    setMovements([]);
    setLoading(true);
    setVisibleCount(5);

    const load = async () => {
      if (!active) return;
      if (running) { queued = true; return; }
      running = true;
      try {
        const [data, latestExits] = await Promise.all([
          fetchMovementsByEmployeeId(employeeId),
          fetchExitMovements(employeeId).catch((err) => {
            console.warn("Could not load employee exits:", err);
            return exits;
          }),
        ]);
        exits = latestExits;
        if (active) {
          const history = withOriginalJoin([...(data || []), ...exits], employeeRef.current);
          setMovements(withLatestStatusOnExits(history, employeeRef.current));
        }
      } catch (err) {
        // Keep the last confirmed history on a transient refresh failure.
        if (active) console.warn("Could not load employee movements:", err);
      } finally {
        running = false;
        if (active) {
          setLoading(false);
          if (queued) { queued = false; schedule(); }
        }
      }
    };
    const schedule = () => {
      clearTimeout(debounce);
      debounce = setTimeout(() => { void load(); }, 150);
    };
    const handleCreated = (event: Event) => {
      if ((event as CustomEvent<EmployeeMovement>).detail?.employee_id === employeeId) schedule();
    };
    refreshRef.current = schedule;
    void load();
    window.addEventListener("employee-movement-created", handleCreated);
    return () => {
      active = false;
      refreshRef.current = null;
      clearTimeout(debounce);
      window.removeEventListener("employee-movement-created", handleCreated);
    };
  }, [employee.id]);

  useEffect(() => {
    // The profile's visible-page refresh also updates pending/applied history.
    const changed = employeeRef.current !== employee;
    employeeRef.current = employee;
    if (changed) refreshRef.current?.();
  }, [employee]);

  const currentId = currentMovementId(movements);
  const statusMovements = useMemo(() => movements.filter((m) => !isExitMovement(m)), [movements]);
  const totalCount = movements.length;
  const pagedList = movements.slice(0, visibleCount);
  const currentShown = pagedList.length;

  return (
    <div className="bg-white border border-border rounded-sm sm:rounded-md p-5 sm:p-6 shadow-xs space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[13px] font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider">{$ui("EMPLOYEE MOVEMENT INFO")}</h3>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPrivacyHidden((prev) => !prev)}
            className="px-3.5 py-1 rounded-full border border-sky-400 text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/40 text-xs transition-colors cursor-pointer"
          >
            <span>{privacyHidden ? $ui("Show Privacy") : $ui("Hide Privacy")}</span>
          </button>
        </div>
      </div>

      {loading && movements.length === 0 ? (
        <div className="py-8 text-center text-xs text-muted-foreground">{$ui("Loading movements...")}</div>
      ) : movements.length === 0 ? (
        <div className="text-center py-10 bg-muted rounded border border-dashed border-border text-xs text-muted-foreground">
          <div className="w-10 h-10 mx-auto mb-2 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
            <i className="ri-history-line text-lg" />
          </div>
          <p className="font-semibold text-foreground">{$ui("No movements recorded")}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Status change history will appear here once recorded")}</p>
        </div>
      ) : (
        <div className="space-y-6">
          {pagedList.map((m, idx) => (
            <EmployeeMovementCard
              key={m.id || idx}
              movement={m}
              employee={employee}
              isCurrent={m.id === currentId}
              privacyHidden={privacyHidden}
            />
          ))}
        </div>
      )}

      {totalCount > 0 && (
        <div className="flex items-center justify-between pt-1 text-xs text-muted-foreground">
          {visibleCount < totalCount ? (
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => Math.min(prev + 5, totalCount))}
              className="text-sky-600 dark:text-sky-400 font-semibold hover:underline cursor-pointer"
            >{$ui("Load More")}</button>
          ) : (
            <div />
          )}
          <span className="font-normal text-muted-foreground">
            {currentShown}{" "}{$ui("of")}{" "}{totalCount}
          </span>
        </div>
      )}

      <EmployeeMovementAttachmentSection
        employee={employee}
        movements={statusMovements}
        categoryKey="movement"
      />

    </div>
  );
};

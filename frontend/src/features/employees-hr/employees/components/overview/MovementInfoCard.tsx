import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useEffect, useCallback } from "react";
import type { Employee } from "../../types";
import { fetchMovementsByEmployeeId } from "@/features/employees-hr/status-changes/services/movementService";
import type { EmployeeMovement } from "@/features/employees-hr/status-changes/types";
import { EmployeeMovementCard } from "./movements/EmployeeMovementCard";
import { EmployeeMovementAttachmentSection } from "./movements/EmployeeMovementAttachmentSection";
import { buildInitialEmploymentRecord } from "./movements/movementDisplayUtils";

interface MovementInfoCardProps {
  employee: Employee;
}

export const MovementInfoCard: React.FC<MovementInfoCardProps> = ({ employee }) => {
  const $ui = useAppUiText();
  const [movements, setMovements] = useState<EmployeeMovement[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [privacyHidden, setPrivacyHidden] = useState<boolean>(false);
  const [visibleCount, setVisibleCount] = useState<number>(5);

  const loadEmployeeMovements = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchMovementsByEmployeeId(employee.id);
      const sorted = [...(data || [])].sort((a, b) => {
        const timeA = new Date(a.effective_date || a.created_at || 0).getTime();
        const timeB = new Date(b.effective_date || b.created_at || 0).getTime();
        return timeB - timeA;
      });
      const initialJoin = employee ? buildInitialEmploymentRecord(employee)[0] : null;
      const joinRecord = sorted.find((movement) =>
        movement.id === initialJoin?.id || movement.title?.trim().toLowerCase() === "join"
      );
      const enriched = joinRecord && initialJoin
        ? sorted.map((movement) => movement.id === joinRecord.id
            ? { ...initialJoin, ...movement, new_values: { ...initialJoin.new_values, ...movement.new_values } }
            : movement)
        : sorted;
      const combined = initialJoin && !joinRecord ? [...sorted, initialJoin] : enriched;
      setMovements(combined.sort((a, b) => {
        const timeA = new Date(a.effective_date || a.created_at || 0).getTime();
        const timeB = new Date(b.effective_date || b.created_at || 0).getTime();
        return timeB - timeA;
      }));
    } catch (err) {
      console.warn("Could not load employee movements:", err);
      if (employee) {
        setMovements(buildInitialEmploymentRecord(employee));
      }
    } finally {
      setLoading(false);
    }
  }, [employee]);

  useEffect(() => {
    loadEmployeeMovements();
    const handleCreated = (event: Event) => {
      const created = (event as CustomEvent<EmployeeMovement>).detail;
      if (created?.employee_id !== employee.id) return;
      setMovements((prev) => {
        const next = [created, ...prev.filter((movement) => movement.id !== created.id)];
        return next.sort((a, b) => {
          const timeA = new Date(a.effective_date || a.created_at || 0).getTime();
          const timeB = new Date(b.effective_date || b.created_at || 0).getTime();
          return timeB - timeA;
        });
      });
    };
    window.addEventListener("employee-movement-created", handleCreated);
    return () => window.removeEventListener("employee-movement-created", handleCreated);
  }, [loadEmployeeMovements, employee.id]);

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
              isCurrent={idx === 0}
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
        movements={movements}
        categoryKey="movement"
      />

    </div>
  );
};

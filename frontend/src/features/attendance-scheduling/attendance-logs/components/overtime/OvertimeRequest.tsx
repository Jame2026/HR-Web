import { useEffect, useState } from "react";
import { LeaveFormSection } from "@/features/leave-holidays/leave/components/form/LeaveFormSection";
import { approvalApi, type ApprovalPreviewData } from "@/features/system-admin-audit/approval-flows/api";
import { useUiText } from "@/hooks/useUiText";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { api, ApiClientError } from "@/shared/lib/apiClient";
import { compareBiometricIds } from "@/lib/biometricUtils";
import { loadOvertimeTypes } from "../../hooks/useOvertimeTypes";
import type { Employee } from "../../types";
import { DirectOvertimeForm } from "./DirectOvertimeForm";

type Props = {
  onBack: () => void;
  onSaved: () => void;
} & (
  | { mode: "request"; employee: Employee }
  | { mode: "request_for" | "direct"; branchId: string | null }
);

type State =
  | { status: "loading" }
  | { status: "failed" | "empty" }
  | { status: "ready"; typeNames: string[]; employees: Employee[]; approval?: ApprovalPreviewData | null };

async function loadEmployees(branchId: string | null, signal: AbortSignal) {
  try {
    // The directory applies the user's access scope independently of the Overtime list filter.
    const employees = await api.get<Employee[]>("/employees/directory", { signal });
    return [...employees].sort((a, b) =>
      compareBiometricIds(a.biometric_user_id, b.biometric_user_id) ||
      `${a.last_name} ${a.first_name}`.localeCompare(`${b.last_name} ${b.first_name}`)
    );
  } catch (error) {
    // Attendance managers may have overtime access without Employees module access.
    if (!(error instanceof ApiClientError) || error.statusCode !== 403 || signal.aborted) throw error;
    const params = new URLSearchParams({ limit: "1" });
    if (branchId) params.set("branchId", branchId);
    const attendance = await api.get<{ employees: Employee[]; recordEmployees?: Employee[] }>(
      `/attendance/employees-with-records?${params}`, { signal },
    );
    return attendance.recordEmployees ?? attendance.employees;
  }
}

async function loadRequest(employeeId: string | undefined, branchId: string | null, signal: AbortSignal): Promise<State> {
  const [types, employees, approval] = await Promise.all([
    loadOvertimeTypes(signal),
    employeeId ? undefined : loadEmployees(branchId, signal),
    employeeId ? approvalApi.getPreview("overtime", employeeId, undefined, signal) : undefined,
  ]);
  if (employees && !employees.length) return { status: "empty" };
  return { status: "ready", typeNames: types.map(type => type.name), employees: employees ?? [], approval };
}

function RequestSkeleton({ self }: Readonly<{ self: boolean }>) {
  const ui = useUiText();
  return (
    <div>
      <output className="sr-only">{ui("Loading...")}</output>
      <RequestSkeletonFields self={self} />
    </div>
  );
}

function RequestSkeletonFields({ self }: Readonly<{ self: boolean }>) {
  return (
    <div aria-hidden="true" className="create-leave-sections space-y-4">
      <LeaveFormSection title="EMPLOYEE INFO">
        {self ? (
          <div className="flex items-center gap-6 rounded-lg border bg-muted/20 p-4">
            <Skeleton className="size-14 shrink-0 rounded-full md:size-40" />
            <div className="grid flex-1 grid-cols-1 gap-4 md:grid-cols-3">
              {["name", "code", "position", "department", "site", "type"].map(field => (
                <Skeleton key={field} className="h-5 last:w-2/3 max-md:[&:nth-child(n+3)]:hidden" />
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Skeleton className="h-4 w-36 sm:mr-16" />
            <Skeleton className="h-9 rounded-md sm:flex-1" />
          </div>
        )}
      </LeaveFormSection>
      <LeaveFormSection title="Overtime Type Info">
        <div className="space-y-3.5">
          {["type", "from", "to", "start", "end", "break", "period", "reason", "remark"].map(field => (
            <div key={field} className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Skeleton className="h-4 w-28 sm:mr-24" />
              <Skeleton className={`h-9 w-full rounded-md ${field === "start" || field === "end" ? "max-w-48" : "max-w-md"}`} />
            </div>
          ))}
        </div>
      </LeaveFormSection>
    </div>
  );
}

export function OvertimeRequest(props: Readonly<Props>) {
  const ui = useUiText();
  const self = props.mode === "request" ? props.employee : undefined;
  const branchId = props.mode === "request" ? null : props.branchId;
  const employeeId = self?.id;
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]);
    const timer = setTimeout(async () => {
      try {
        const result = await loadRequest(employeeId, branchId, signal);
        if (!controller.signal.aborted) setState(result);
      } catch {
        if (controller.signal.aborted) return;
        controller.abort();
        setState({ status: "failed" });
      }
    }, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [employeeId, branchId, attempt]);

  function retry() {
    setState({ status: "loading" });
    setAttempt(value => value + 1);
  }

  const data = state.status === "ready" ? state : undefined;
  let placeholder;
  if (state.status === "loading") {
    placeholder = <RequestSkeleton self={Boolean(self)} />;
  } else if (!data) {
    placeholder = (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-card p-5 text-sm">
        <p>{ui(state.status === "empty" ? "No employees found" : "An unexpected error occurred.")}</p>
        <Button type="button" variant="outline" onClick={retry}>{ui("Retry")}</Button>
      </div>
    );
  }

  return (
    <DirectOvertimeForm requestPage formMode={props.mode} onBack={props.onBack} onSaved={props.onSaved}
      employees={self ? [self] : data?.employees ?? []} activeBranchId={branchId}
      initialEmployeeId={employeeId} isEmployeeFixed={Boolean(self)}
      typeNames={data?.typeNames ?? []} initialApproval={data?.approval} placeholder={placeholder} />
  );
}

import { useEffect, useState } from "react";
import { PartnerBranchPrivacyShield } from "@/components/PartnerBranchPrivacyShield";
import { useBranchScope } from "@/context/BranchContext";
import { useUiText } from "@/hooks/useUiText";
import { Button } from "@/shared/components/ui/button";
import { api } from "@/shared/lib/apiClient";
import { CreateOvertimeForm } from "./components/overtime/CreateOvertimeForm";
import { OvertimeActionDropdown } from "./components/overtime/OvertimeActionDropdown";
import { OvertimeSettingsModal } from "./components/overtime/OvertimeSettingsModal";
import { useMyEmployee } from "@/hooks/useMyEmployee";
import { useCanSubmitOvertime } from "./hooks/useCreateOvertime";
import type { Employee } from "./types";
import type { OvertimeStatus } from "./types/overtimeTypes";

interface OvertimeRecord {
  id: string;
  employees: Employee | null;
  from_date: string;
  to_date: string;
  time_in: string;
  time_out: string;
  overtime_type: string;
  overtime_hours: number;
  reason: string;
  status: OvertimeStatus;
}

const statuses = {
  pending: { label: "Pending", color: "bg-amber-500/10 text-amber-800 dark:text-amber-300" },
  approved: { label: "Approved", color: "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300" },
  rejected: { label: "Rejected", color: "bg-red-500/10 text-red-700 dark:text-red-300" },
};
const pageSize = 20;
const headers = ["Employee", "Date", "Overtime Type", "Time In", "Time Out", "Hours", "Reason", "Status"];

function employeeName(employee: Employee | null) {
  return employee?.display_name || employee?.full_name ||
    [employee?.first_name, employee?.last_name].filter(Boolean).join(" ") || "—";
}

function useOvertimeData<T>(url: string) {
  const [data, setData] = useState<T>();
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]);
    async function load() {
      try {
        const result = await api.get<T>(url, { signal });
        if (!controller.signal.aborted) setData(result);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    const timer = setTimeout(load, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [url, revision]);

  function reload() {
    setFailed(false);
    setData(undefined);
    setRevision(previous => previous + 1);
  }
  return { data, failed, reload };
}

function LoadState({ failed, reload }: Readonly<{ failed: boolean; reload: () => void }>) {
  const ui = useUiText();
  return (
    <div role="status" className="flex items-center justify-center gap-3 p-8 text-sm text-muted-foreground">
      {failed ? ui("An unexpected error occurred.") : ui("Loading...")}
      {failed && <Button variant="outline" onClick={reload}>{ui("Try again")}</Button>}
    </div>
  );
}

function NewRequest({ branchId, mode, onBack, onSaved }: Readonly<{
  mode: "direct" | "request_for";
  branchId: string | null;
  onBack: () => void;
  onSaved: () => void;
}>) {
  const ui = useUiText();
  const query = new URLSearchParams({ limit: "1" });
  if (branchId) query.set("branchId", branchId);
  const { data, failed, reload } = useOvertimeData<{ employees: Employee[] }>(
    `/attendance/employees-with-records?${query}`,
  );
  if (!data?.employees.length) {
    return (
      <div className="p-5">
        <Button variant="outline" onClick={onBack}>{ui("Back")}</Button>
        {data ? <p className="p-8 text-center">{ui("No employees found")}</p> : <LoadState failed={failed} reload={reload} />}
      </div>
    );
  }
  return <CreateOvertimeForm employees={data.employees} activeBranchId={branchId}
    formMode={mode} onBack={onBack} onSaved={onSaved} />;
}

function OvertimeTable({ records }: Readonly<{ records: OvertimeRecord[] }>) {
  const ui = useUiText();
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full whitespace-nowrap text-left text-sm">
        <thead className="bg-muted">
          <tr>{headers.map(header => <th key={header} scope="col" className="px-4 py-3 font-medium">{ui(header)}</th>)}</tr>
        </thead>
        <tbody className="divide-y">
          {records.map(record => {
            const status = statuses[record.status];
            return (
              <tr key={record.id} className="hover:bg-muted/40">
                <th scope="row" className="px-4 py-4 font-medium">{employeeName(record.employees)}</th>
                <td className="px-4">{record.from_date}{record.to_date !== record.from_date && ` – ${record.to_date}`}</td>
                <td className="px-4">{ui(record.overtime_type)}</td>
                <td className="px-4">{record.time_in.slice(0, 5)}</td>
                <td className="px-4">{record.time_out.slice(0, 5)}</td>
                <td className="px-4 tabular-nums">{record.overtime_hours}</td>
                <td className="min-w-40 max-w-xs whitespace-normal break-words px-4 py-3">{record.reason}</td>
                <td className="px-4"><span className={`rounded-full px-3 py-1 text-xs font-medium ${status?.color ?? "bg-muted"}`}>
                  {ui(status?.label ?? record.status)}
                </span></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!records.length && <p className="p-8 text-center text-sm text-muted-foreground">{ui("No records found")}</p>}
    </div>
  );
}

function OvertimeList({ branchId }: Readonly<{ branchId: string | null }>) {
  const ui = useUiText();
  const canSubmit = useCanSubmitOvertime();
  const { employee } = useMyEmployee();
  const { isSuperAdmin } = useBranchScope();
  const [action, setAction] = useState<"direct" | "request" | "request_for" | "settings" | null>(null);
  const close = () => setAction(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(0);
  const query = branchId ? `?branchId=${encodeURIComponent(branchId)}` : "";
  const { data, failed, reload } = useOvertimeData<OvertimeRecord[]>(`/attendance/overtime${query}`);

  function refresh() {
    setPage(0);
    reload();
  }
  if (canSubmit && action === "request" && employee) {
    const self = { ...employee, role: employee.role ?? "", department: employee.department ?? "" };
    return <CreateOvertimeForm employees={[self]} initialEmployeeId={self.id} isEmployeeFixed
      formMode="request" onBack={close} onSaved={refresh} />;
  }
  if (canSubmit && (action === "direct" || action === "request_for")) {
    return <NewRequest branchId={branchId} mode={action} onBack={close} onSaved={refresh} />;
  }
  const term = search.trim().toLowerCase();
  const filtered = (data ?? []).filter(row => (!status || row.status === status) &&
    [employeeName(row.employees), row.overtime_type, row.reason].join(" ").toLowerCase().includes(term));
  const pages = Math.ceil(filtered.length / pageSize);

  return (
    <div className="w-full space-y-5 p-3 font-sans sm:p-4 lg:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
        <h1 className="text-xl font-normal tracking-tight sm:text-2xl">{ui("Overtime")}</h1>
        {canSubmit && <OvertimeActionDropdown
          canRequestSelf={Boolean(employee)}
          onCreateNew={() => setAction("direct")}
          onCreateRequest={() => setAction("request")}
          onCreateRequestFor={() => setAction("request_for")}
          onOpenSettings={() => setAction("settings")}
        />}
      </div>
      {canSubmit && action === "settings" && (
        <OvertimeSettingsModal isOpen onClose={close} canManage={isSuperAdmin} />
      )}
      <div className="flex flex-wrap items-center gap-3">
        <input type="search" aria-label={ui("Search")} placeholder={ui("Search...")}
          className="mr-auto h-10 w-full rounded-lg border bg-card px-3 text-sm sm:w-72"
          value={search} onChange={event => { setSearch(event.target.value); setPage(0); }} />
        <select aria-label={ui("Status")} className="h-10 rounded-lg border bg-card px-3 text-sm"
          value={status} onChange={event => { setStatus(event.target.value); setPage(0); }}>
          <option value="">{ui("All Statuses")}</option>
          {Object.entries(statuses).map(([key, value]) => <option key={key} value={key}>{ui(value.label)}</option>)}
        </select>
        <Button variant="outline" disabled={!data} onClick={refresh}>{ui("Refresh")}</Button>
      </div>
      {data ? <>
        <OvertimeTable records={filtered.slice(page * pageSize, (page + 1) * pageSize)} />
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="mr-auto text-muted-foreground">{ui("Overtime Logs")} · {filtered.length} / {data.length}</span>
          {pages > 1 && <>
            <Button size="sm" variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>{ui("Previous page")}</Button>
            {page + 1} / {pages}
            <Button size="sm" variant="outline" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>{ui("Next page")}</Button>
          </>}
        </div>
      </> : <LoadState failed={failed} reload={refresh} />}
    </div>
  );
}

export default function OvertimePage() {
  const { loading, targetBranch, isPartnerBranchBlocked, userBranchName, userBranchId } = useBranchScope();
  const ui = useUiText();
  if (loading) return <p role="status" className="p-5">{ui("Loading...")}</p>;
  if (isPartnerBranchBlocked) {
    return <PartnerBranchPrivacyShield moduleName="Time & Attendance" userBranchName={userBranchName} hasNoBranch={!userBranchId} />;
  }
  return <OvertimeList key={targetBranch} branchId={targetBranch} />;
}

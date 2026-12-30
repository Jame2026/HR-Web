import { useUiText } from "@/hooks/useUiText";
import { uiText } from "@/i18n/ui-text";
import { toast } from "@/components/Toast";
import { api } from "@/shared/lib/apiClient";
import { isRunActive, type MigrationRun } from "./useMigrationRuns";

const STATUS_LABELS: Record<string, string> = {
  collecting: "Collecting", sending: "Sending", completed: "Completed", partial: "Partial",
  failed: "Failed", cancelled: "Cancelled", expired: "Expired",
};

function RunCard({ run, onChanged }: Readonly<{ run: MigrationRun; onChanged: () => Promise<void> }>) {
  const $ui = useUiText();
  const cancel = async () => {
    try {
      await api.post(`/attendance/terminal/migrations/${run.id}/cancel`);
      await onChanged();
    } catch (error) {
      toast(uiText("Error"), error instanceof Error ? error.message : uiText("Failed"), "error");
    }
  };
  const done = run.items.filter((item) => item.status === "completed").length;

  return (
    <details className="rounded-lg border border-border bg-white p-3 text-xs" open={isRunActive(run)}>
      <summary className="cursor-pointer font-semibold">
        {run.source_device.device_name} → {run.target_device.device_name} · {$ui(STATUS_LABELS[run.status] ?? run.status)} · {done}/{run.items.length} · {new Date(run.created_at).toLocaleString()}
      </summary>
      {isRunActive(run) && (
        <button type="button" onClick={cancel} className="mt-2 rounded border border-input px-3 py-1">{$ui("Cancel")}</button>
      )}
      <ul className="mt-2 max-h-72 divide-y divide-border overflow-y-auto">
        {run.items.map((item) => (
          <li key={item.id} className="flex flex-wrap justify-between gap-2 py-1">
            <span>{item.employee.first_name} {item.employee.last_name} ({item.pin})</span>
            <span>{$ui(STATUS_LABELS[item.status] ?? item.status)}{item.error ? ` — ${$ui(item.error)}` : ""}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function MigrationRunList({ runs, failed, onChanged }: Readonly<{
  runs: MigrationRun[]; failed: boolean; onChanged: () => Promise<void>;
}>) {
  const $ui = useUiText();
  return (
    <div className="space-y-2">
      {failed && <p role="alert" className="text-xs text-red-600">{$ui("Could not load migrations")}</p>}
      {runs.map((run) => <RunCard key={run.id} run={run} onChanged={onChanged} />)}
    </div>
  );
}

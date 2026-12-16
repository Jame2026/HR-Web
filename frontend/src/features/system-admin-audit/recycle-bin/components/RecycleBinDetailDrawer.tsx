import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { api } from "@/shared/lib/apiClient";
import { isPhoneSyntheticEmail, syntheticEmailToPhone } from "@/lib/phoneUtils";
import { useEffect, useState } from "react";
import type { BinItem } from "../types";
import { getModuleConfig } from "../recycleBinUtils";
import { formatDMY } from "@/features/employees-hr/employees/dateUtils";
import { formatDateTime } from "../formatDateTime";

interface Deletion {
  at: string;
  by: string | null;
  role: string | null;
  description: string | null;
  reason: string | null;
}

interface RecycleBinDetailDrawerProps {
  item: BinItem | null;
  isAdmin: boolean;
  working: boolean;
  /** Branch id → name, to show the BU instead of an id. */
  branchNames: ReadonlyMap<string, string>;
  onClose: () => void;
  onRestore: (item: BinItem) => void;
  onConfirmDelete: (item: BinItem) => void;
}

/** Shown in the header and the "Deleted" section instead of the field list. */
const HIDDEN_KEYS = new Set(["id", "deleted_at", "deleted_by"]);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?$/;

const formatActor = (value: string | null | undefined) =>
  !value ? "—" : isPhoneSyntheticEmail(value) ? syntheticEmailToPhone(value) : value;

/** "employees_missions_employee_idToemployees" → "Employee"; "mission_type" → "Mission type". */
function fieldLabel(key: string): string {
  if (/^employees?(_|$)/.test(key)) return "Employee";
  if (key === "requested_time_in") return "Requested time in";
  if (key === "requested_time_out") return "Requested time out";
  if (key === "branch_id") return "BU";
  const words = key.replace(/_id$/, "").replace(/_/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function fieldValue(key: string, value: unknown, branchNames: ReadonlyMap<string, string>): string {
  if (value === null || value === undefined || value === "") return "—";
  if (key === "branch_id" && typeof value === "string") return branchNames.get(value) ?? value;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  // Time-of-day columns come back on 1970-01-01; show only the time.
  if (typeof value === "string" && value.startsWith("1970-01-01T")) return value.slice(11, 16);
  if (typeof value === "string" && ISO_DATE.test(value)) {
    return value.length === 10 || value.endsWith("T00:00:00.000Z") ? formatDMY(value) : formatDateTime(value);
  }
  if (Array.isArray(value)) return value.map((entry) => fieldValue("", entry, branchNames)).join(", ") || "—";
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    const person = [record.last_name, record.first_name].filter(Boolean).join(" ") || record.full_name || record.display_name;
    if (person) return String(person);
    const named = record.name ?? record.title;
    if (named) return String(named);
    return Object.entries(record).filter(([k]) => k !== "id" && !k.endsWith("_id")).map(([, v]) => fieldValue("", v, branchNames)).join(" · ") || "—";
  }
  return String(value);
}

/** Right-side panel with a deleted record's details and why it was deleted; works for every Recycle Bin table. */
export function RecycleBinDetailDrawer({
  item, isAdmin, working, branchNames, onClose, onRestore, onConfirmDelete,
}: RecycleBinDetailDrawerProps) {
  const $ui = useAppUiText();
  const [row, setRow] = useState<Record<string, unknown> | null>(null);
  const [deletion, setDeletion] = useState<Deletion | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!item) return;
    let cancelled = false;
    setRow((item.raw as Record<string, unknown>) ?? null);
    setDeletion(null);
    setError("");
    setLoading(true);
    api.get<{ row: Record<string, unknown>; deletion: Deletion | null }>(`/recycle-bin/${item.table}/${encodeURIComponent(String(item.id))}`)
      .then((data) => {
        if (cancelled) return;
        if (data?.row) setRow(data.row);
        setDeletion(data?.deletion ?? null);
      })
      .catch((cause: unknown) => { if (!cancelled) setError(cause instanceof Error ? cause.message : $ui("Unable to load details.")); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [item, $ui]);

  useEffect(() => {
    if (!item) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [item, onClose]);

  if (!item) return null;
  const cfg = getModuleConfig(item.table);
  const fields = Object.entries(row ?? {}).filter(([key]) => !HIDDEN_KEYS.has(key));

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-labelledby="recycle-bin-detail-title">
      <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs transition-opacity" onClick={onClose} />
      <div className="relative flex h-full w-full flex-col bg-white shadow-2xl animate-in slide-in-from-right duration-200 sm:w-[460px]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border p-6">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted px-2 py-0.5 text-[11px] font-semibold text-foreground">
              <i className={`${cfg?.icon || "ri-folder-line"} text-xs text-muted-foreground`} aria-hidden="true" />
              {$ui(cfg?.name || item.table)}
            </span>
            <h3 id="recycle-bin-detail-title" className="mt-2 text-base font-extrabold text-foreground break-words">{$ui(item.label)}</h3>
            {item.detail && <p className="mt-0.5 text-xs text-muted-foreground">{item.detail}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label={$ui("Close")} className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-accent">
            <i className="ri-close-line text-lg" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {/* Deleted */}
          <section className="rounded-xl border border-rose-100 bg-rose-50/60 p-4">
            <h4 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-rose-700">
              <i className="ri-delete-bin-line" aria-hidden="true" />{$ui("Deleted")}
            </h4>
            <dl className="mt-3 grid grid-cols-[110px_1fr] gap-y-2 text-xs">
              <dt className="text-muted-foreground">{$ui("When")}</dt>
              <dd className="font-medium text-foreground">{formatDateTime(deletion?.at ?? item.deleted_at)}</dd>
              <dt className="text-muted-foreground">{$ui("By")}</dt>
              <dd className="font-medium text-foreground break-all">
                {formatActor(deletion?.by ?? item.deleted_by)}
                {deletion?.role && <span className="ml-1 font-normal text-muted-foreground">({deletion.role})</span>}
              </dd>
              <dt className="text-muted-foreground">{$ui("Reason")}</dt>
              <dd className="whitespace-pre-wrap break-words font-medium text-foreground">
                {loading ? <span className="text-muted-foreground">{$ui("Loading...")}</span> : deletion?.reason || <span className="font-normal text-muted-foreground">{$ui("No reason recorded")}</span>}
              </dd>
            </dl>
          </section>

          {/* Record */}
          <section>
            <h4 className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{$ui("Record details")}</h4>
            {error && <p role="alert" className="mt-2 text-xs text-destructive">{error}</p>}
            <dl className="mt-3 grid grid-cols-[130px_1fr] gap-x-3 gap-y-2.5 text-xs">
              {fields.map(([key, value]) => (
                <div key={key} className="contents">
                  <dt className="text-muted-foreground">{$ui(fieldLabel(key))}</dt>
                  <dd className="break-words font-medium text-foreground">{fieldValue(key, value, branchNames)}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        {/* Actions */}
        <div className="flex gap-3 border-t border-border bg-muted p-6">
          <button
            type="button"
            disabled={working}
            onClick={() => { onRestore(item); onClose(); }}
            className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground shadow-xs transition-colors disabled:opacity-50"
          >
            <i className="ri-refresh-line" aria-hidden="true" />{$ui("Restore")}
          </button>
          {isAdmin && (
            <button
              type="button"
              disabled={working}
              onClick={() => { onConfirmDelete(item); onClose(); }}
              className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-rose-200 px-4 py-2.5 text-xs font-bold text-rose-600 transition-colors hover:bg-rose-50 disabled:opacity-50"
            >
              <i className="ri-delete-bin-line" aria-hidden="true" />{$ui("Delete forever")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

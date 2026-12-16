import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useEffect, useMemo, useState } from "react";
import { api } from "@/shared/lib/apiClient";
import { cn } from "@/lib/utils";
import { AppIcon } from "@/shared/components/ui/app-icon";
import type { Employee } from "../../types";
import { getLeaveEmployeeName } from "../../utils/leaveDisplayUtils";
import {
  previewLeaveProrate,
  type LeaveTypePolicyConfig,
  type ProratePreviewResult,
} from "../../services/leaveSettingsService";
import {
  FORM_INPUT_CLASS,
  FormRow,
  LeaveTypeSectionCard,
} from "./LeaveTypeFormControls";
import { LeaveTypeCarryBreakdown } from "./LeaveTypeCarryBreakdown";

interface LeaveTypeProratePreviewProps {
  leaveTypeId?: string;
  code: string;
  name: string;
  policyConfig: LeaveTypePolicyConfig;
  rulesInvalid: boolean;
}

const STATUS_LABELS: Record<
  ProratePreviewResult["status"],
  { label: string; className: string }
> = {
  credited: {
    label: "Credited",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  pending_probation: {
    label: "Pending (probation)",
    className: "bg-amber-50 text-amber-700 border-amber-200",
  },
  forfeited: {
    label: "Forfeited on exit",
    className: "bg-rose-50 text-rose-700 border-rose-200",
  },
  manual_review: {
    label: "HR review needed",
    className: "bg-violet-50 text-violet-700 border-violet-200",
  },
  ineligible: {
    label: "Not entitled",
    className: "bg-slate-100 text-slate-600 border-slate-200",
  },
  not_started: {
    label: "Not started",
    className: "bg-slate-100 text-slate-600 border-slate-200",
  },
};

const ROUNDING_METHOD_LABELS: Record<
  ProratePreviewResult["policy"]["rounding_method"],
  string
> = {
  nearest: "Nearest",
  up: "Round up",
  down: "Round down",
  nearest_half: "Nearest half day",
};

const ROUNDING_PRECISION_LABELS = [
  "Whole days",
  "1 decimal place",
  "2 decimal places",
];

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function formatDays(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value))
    return "—";
  return Number.isInteger(value)
    ? String(value)
    : value.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

let cachedEmployees: Employee[] | null = null;

async function loadPreviewEmployees(): Promise<Employee[]> {
  if (cachedEmployees?.length) return cachedEmployees;
  const directory = await api
    .get<Employee[]>("/employees/directory")
    .catch(() => null);
  if (directory && directory.length > 0) {
    cachedEmployees = directory;
    return directory;
  }
  const team = await api
    .get<{ employees?: Employee[] }>("/leaves/team")
    .catch(() => null);
  cachedEmployees = team?.employees ?? [];
  return cachedEmployees;
}

export const LeaveTypeProratePreview: React.FC<
  LeaveTypeProratePreviewProps
> = ({ leaveTypeId, code, name, policyConfig, rulesInvalid }) => {
  const $ui = useAppUiText();
  const [employees, setEmployees] = useState<Employee[]>(cachedEmployees ?? []);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Employee | null>(null);
  const [asOf, setAsOf] = useState(todayIso);
  const [result, setResult] = useState<ProratePreviewResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [listOpen, setListOpen] = useState(false);

  const [employeesLoading, setEmployeesLoading] = useState(false);

  const refreshEmployees = React.useCallback(() => {
    setEmployeesLoading(true);
    return loadPreviewEmployees()
      .then((rows) => setEmployees(rows))
      .finally(() => setEmployeesLoading(false));
  }, []);

  useEffect(() => {
    void refreshEmployees();
  }, [refreshEmployees]);

  useEffect(() => {
    setResult(null);
  }, [policyConfig]);

  const matches = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return employees.slice(0, 20);
    return employees
      .filter((emp) => {
        const haystack =
          `${getLeaveEmployeeName(emp)} ${emp.employee_code ?? ""}`.toLowerCase();
        return haystack.includes(needle);
      })
      .slice(0, 20);
  }, [employees, search]);

  const runPreview = async () => {
    if (!selected || !code.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const data = await previewLeaveProrate({
        employee_id: selected.id,
        leave_type_id: leaveTypeId,
        code: code.trim(),
        name: name.trim() || undefined,
        policy_config: policyConfig,
        as_of: asOf || undefined,
      });
      setResult(data);
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : $ui("Preview failed"));
    } finally {
      setLoading(false);
    }
  };

  const status = result ? STATUS_LABELS[result.status] : null;

  return (
    <LeaveTypeSectionCard id="section-preview" title="Preview">
      <div className="space-y-4">
        <FormRow label="Employee" htmlFor="prorate-preview-employee">
          <div className="relative max-w-[460px]">
            <input
              id="prorate-preview-employee"
              type="search"
              role="combobox"
              aria-expanded={listOpen}
              aria-controls="prorate-preview-employee-options"
              autoComplete="off"
              value={
                selected && !listOpen ? getLeaveEmployeeName(selected) : search
              }
              placeholder={$ui("Search by name or employee code")}
              onFocus={() => {
                setListOpen(true);
                if (employees.length === 0 && !employeesLoading)
                  void refreshEmployees();
              }}
              onBlur={() => window.setTimeout(() => setListOpen(false), 150)}
              onChange={(e) => {
                setSearch(e.target.value);
                setListOpen(true);
              }}
              className={FORM_INPUT_CLASS}
            />
            {listOpen && (
              <ul
                id="prorate-preview-employee-options"
                role="listbox"
                className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 text-[13px] shadow-lg dark:border-border dark:bg-card"
              >
                {matches.length === 0 ? (
                  <li className="px-3 py-2 text-slate-400">
                    {employeesLoading
                      ? $ui("Loading employees...")
                      : $ui("No employees found")}
                  </li>
                ) : (
                  matches.map((emp) => (
                    <li
                      key={emp.id}
                      role="option"
                      aria-selected={selected?.id === emp.id}
                    >
                      <button
                        type="button"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => {
                          setSelected(emp);
                          setSearch("");
                          setListOpen(false);
                          setResult(null);
                        }}
                        className="flex w-full cursor-pointer items-center justify-between gap-3 px-3 py-1.5 text-left hover:bg-slate-50 dark:hover:bg-muted"
                      >
                        <span className="truncate text-slate-800 dark:text-slate-200">
                          {getLeaveEmployeeName(emp)}
                        </span>
                        <span className="shrink-0 text-[11px] text-slate-400">
                          {emp.employee_code ?? ""}
                        </span>
                      </button>
                    </li>
                  ))
                )}
              </ul>
            )}
          </div>
        </FormRow>

        <FormRow label="As Of" htmlFor="prorate-preview-as-of">
          <div className="flex flex-wrap items-center gap-3">
            <input
              id="prorate-preview-as-of"
              type="date"
              value={asOf}
              onChange={(e) => setAsOf(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-[13px] text-slate-800 focus:border-[#2F80C8] focus:outline-none dark:border-border dark:bg-background dark:text-slate-200"
            />
            <button
              type="button"
              onClick={runPreview}
              disabled={!selected || loading || rulesInvalid || !code.trim()}
              className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-[#2F80C8] px-4 text-xs font-medium text-white transition-colors hover:bg-[#266eb0] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <AppIcon
                className={
                  loading
                    ? "ri-loader-4-line animate-spin text-sm"
                    : "ri-calculator-line text-sm"
                }
              />
              <span>{$ui(loading ? "Calculating..." : "Preview")}</span>
            </button>
            {rulesInvalid && (
              <span className="text-[12px] text-rose-600">
                {$ui("Fix the earning rules first.")}
              </span>
            )}
          </div>
        </FormRow>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-700"
          >
            {error}
          </div>
        )}

        {result && status && (
          <div className="space-y-4 rounded-xl border border-slate-200 p-4 dark:border-border">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                  {result.employee.name}
                  {result.employee.code && (
                    <span className="ml-2 text-xs font-normal text-slate-400">
                      {result.employee.code}
                    </span>
                  )}
                </p>
                <p className="text-[12px] text-slate-500">
                  {[
                    result.employee.branch,
                    result.employee.contract_type,
                    result.employee.hiring_status,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${status.className}`}
              >
                {$ui(status.label)}
              </span>
            </div>

            <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-[12px] sm:grid-cols-3 lg:grid-cols-4">
              {[
                ["Joining date", result.employee.join_date ?? "—"],
                [
                  "Confirmed",
                  result.employee.confirmed_at
                    ? result.employee.confirmed_source === "probation_length"
                      ? `${result.employee.confirmed_at} (${$ui("auto, after probation")})`
                      : result.employee.confirmed_at
                    : $ui("Not confirmed"),
                ],
                ["Last working day", result.employee.exit_date ?? "—"],
                ["As of", result.as_of],
                [
                  "Policy",
                  `${result.policy.leave_type} · ${
                    result.policy.saved_on
                      ? $ui("Saved {{date}}", { date: result.policy.saved_on })
                      : $ui("New leave type")
                  }${result.policy.is_draft ? ` (${$ui("with unsaved changes")})` : ""}`,
                ],
                [
                  "Monthly entitlement",
                  formatDays(result.policy.monthly_entitlement),
                ],
                result.policy.entitlement_source === "fixed"
                  ? [
                      "Fixed amount",
                      $ui("{{year}} days / year (policy)", {
                        year: formatDays(result.policy.annual_allowance),
                      }),
                    ]
                  : [
                      "Annual allowance",
                      `${formatDays(result.policy.annual_allowance)} · ${$ui("from employee profile")}`,
                    ],
                [
                  "Rounding",
                  result.policy.rounding_method === "nearest_half"
                    ? $ui(ROUNDING_METHOD_LABELS.nearest_half)
                    : `${$ui(ROUNDING_METHOD_LABELS[result.policy.rounding_method])} · ${$ui(
                        ROUNDING_PRECISION_LABELS[
                          result.policy.rounding_precision
                        ] ?? "1 decimal place",
                      )}`,
                ],
              ].map(([label, value]) => (
                <div key={String(label)} className="min-w-0">
                  <dt className="text-slate-500">{$ui(String(label))}</dt>
                  <dd
                    className={cn(
                      "font-medium text-slate-800 dark:text-slate-200",
                      label === "Annual allowance" ? "min-w-0" : "truncate",
                    )}
                  >
                    {value}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {[
                {
                  label: "Credited",
                  value: result.totals.credited,
                  tone: "text-emerald-700",
                },
                {
                  label: "Pending (probation)",
                  value: result.totals.pending,
                  tone: "text-amber-700",
                },
                {
                  label: "Seniority",
                  value: result.totals.seniority,
                  tone: "text-slate-800",
                },
                {
                  label: "Carried in",
                  value: result.totals.carried_in,
                  tone: "text-slate-800",
                  note: result.totals.carried_in_pending
                    ? $ui("+{{days}} pending", { days: formatDays(result.totals.carried_in_pending) })
                    : undefined,
                },
                {
                  label: "Used or pending",
                  value: result.totals.used,
                  tone: "text-slate-800",
                },
                {
                  label: "Available",
                  value: result.totals.available,
                  tone: "text-[#2F80C8]",
                },
              ].map((tile) => (
                <div
                  key={tile.label}
                  className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-muted/40"
                >
                  <p className="text-[11px] text-slate-500">
                    {$ui(tile.label)}
                  </p>
                  <p
                    className={`text-base font-semibold ${tile.tone} dark:text-slate-100`}
                  >
                    {formatDays(tile.value)}
                  </p>
                  {"note" in tile && tile.note && (
                    <p className="text-[11px] font-medium text-amber-700">{tile.note}</p>
                  )}
                </div>
              ))}
            </div>

            {!result.employee.confirmed_at &&
              policyConfig.require_probation_confirmation &&
              policyConfig.probation_length_months === 0 && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-[12px] text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                  {$ui("This employee has no confirmation date and Probation Length is 0, so their leave stays pending. Set Probation Length in the Probation section, or set a confirmation date on the employee.")}
                </p>
              )}
            {result.carry_forward && (
              <LeaveTypeCarryBreakdown carry={result.carry_forward} toYear={result.year} />
            )}

            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-border">
              <table className="w-full min-w-[560px] border-collapse text-[12px]">
                <thead>
                  <tr className="bg-[#fafafa] text-left text-slate-800 dark:bg-muted dark:text-slate-200">
                    <th className="border-b border-slate-200 px-3 py-2 font-semibold dark:border-border">
                      {$ui("Month")}
                    </th>
                    <th className="border-b border-slate-200 px-3 py-2 font-semibold dark:border-border">
                      {$ui("Days worked")}
                    </th>
                    <th className="border-b border-slate-200 px-3 py-2 font-semibold dark:border-border">
                      {$ui("Earned")}
                    </th>
                    <th className="border-b border-slate-200 px-3 py-2 font-semibold dark:border-border">
                      {$ui("Status")}
                    </th>
                    <th className="border-b border-slate-200 px-3 py-2 font-semibold dark:border-border">
                      {$ui("Calculation")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {result.months.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-3 py-3 text-center text-slate-500"
                      >
                        {$ui("Nothing earned up to this date.")}
                      </td>
                    </tr>
                  ) : (
                    result.months.map((month) => (
                      <tr
                        key={`${month.year ?? result.year}-${month.status}-${month.month}`}
                        className="border-b border-slate-100 last:border-b-0 dark:border-border"
                      >
                        <td className="px-3 py-1.5 text-slate-800 dark:text-slate-200">
                          {month.label}
                        </td>
                        <td className="px-3 py-1.5 text-slate-700 dark:text-slate-300">
                          {month.eligible_days}
                        </td>
                        <td className="px-3 py-1.5 font-medium text-slate-800 dark:text-slate-200">
                          {formatDays(month.days)}
                        </td>
                        <td className="px-3 py-1.5">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              month.status === "pending"
                                ? "bg-amber-50 text-amber-700"
                                : "bg-emerald-50 text-emerald-700"
                            }`}
                          >
                            {$ui(
                              month.status === "pending"
                                ? "Pending"
                                : "Credited",
                            )}
                          </span>
                        </td>
                        <td className="px-3 py-1.5 text-slate-500">
                          {month.explanation_key
                            ? $ui(
                                month.explanation_key,
                                month.explanation_values,
                              )
                            : $ui(month.explanation)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </LeaveTypeSectionCard>
  );
};

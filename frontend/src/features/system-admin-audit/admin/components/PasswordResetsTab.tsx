import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useMemo, useState } from "react";
import { Inbox, RefreshCw } from "lucide-react";
import { confirmAction, type ConfirmationTone } from "@/shared/components/ui/confirmation";
import type { PasswordResetRequest } from "../types";
import { PAGE_SIZES } from "../utils/pagination";
import { TablePagination } from "./TablePagination";
import { PasswordResetRow, type PasswordResetActions } from "./passwordResets/PasswordResetRow";
import { PasswordResetFiltersBar } from "./passwordResets/PasswordResetFiltersBar";
import { PasswordResetExportMenu } from "./passwordResets/PasswordResetExportMenu";
import { applyResetFilters, type ResetFilters } from "./passwordResets/passwordResetTabUtils";

interface PasswordResetsTabProps {
  passwordResetRequests: PasswordResetRequest[];
  loading: boolean;
  actingResetId: string | null;
  onRefresh: () => void;
  onDeleteRequest: (request: PasswordResetRequest) => void;
  onPasswordResetAction: (requestId: string, action: "approve" | "reject") => void;
}

const NO_FILTERS: ResetFilters = { status: "all", query: "", type: "all", date: "all" };

const COLUMNS = ["User", "Status", "Requested", "Reviewed", "Actions"];

interface RequestTableProps extends PasswordResetActions {
  rows: PasswordResetRequest[];
  actingResetId: string | null;
}

function RequestTable({ rows, actingResetId, ...actions }: Readonly<RequestTableProps>) {
  const $ui = useAppUiText();

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] border-separate border-spacing-0 text-left">
        <thead>
          <tr>
            {COLUMNS.map((column) => (
              <th key={column} scope="col" className={`h-14 border-b border-border bg-slate-50 px-4 !text-sm !font-normal text-foreground sm:px-6 dark:bg-slate-900 ${column === "Actions" ? "text-right" : ""}`}>
                {$ui(column)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((request) => (
            <PasswordResetRow key={request.id} request={request} acting={actingResetId === request.id} {...actions} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const PasswordResetsTab = memo(function PasswordResetsTab({
  passwordResetRequests,
  loading,
  actingResetId,
  onRefresh,
  onDeleteRequest,
  onPasswordResetAction,
}: PasswordResetsTabProps) {
  const $ui = useAppUiText();
  const [filters, setFilters] = useState<ResetFilters>(NO_FILTERS);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);

  const filtered = useMemo(
    () => applyResetFilters(passwordResetRequests, filters),
    [passwordResetRequests, filters],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * pageSize;
  const pageRows = filtered.slice(startIndex, startIndex + pageSize);
  const hasFilters = filters.status !== "all" || filters.type !== "all" || filters.date !== "all" || filters.query !== "";

  const changeFilters = (next: ResetFilters) => {
    setFilters(next);
    setPage(1);
  };

  const confirmThen = async (message: string, tone: ConfirmationTone, run: () => void) => {
    const confirmed = await confirmAction({ message, tone, confirmLabel: "Confirm" });
    if (confirmed) run();
  };

  const actions: PasswordResetActions = {
    onApprove: (request) =>
      void confirmThen($ui("Are you sure you want to approve this password reset request?"), "standard", () => onPasswordResetAction(request.id, "approve")),
    onReject: (request) =>
      void confirmThen($ui("Are you sure you want to reject this password reset request?"), "danger", () => onPasswordResetAction(request.id, "reject")),
    onResend: (request) =>
      void confirmThen($ui("Send the password reset link to this user again?"), "standard", () => onPasswordResetAction(request.id, "approve")),
    // Delete asks for confirmation itself.
    onDelete: onDeleteRequest,
  };

  return (
    <section aria-label={$ui("Password reset requests")} className="overflow-hidden rounded-[12px] border border-border bg-background">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4 sm:px-6 sm:py-5">
        <div>
          <h2 className="!text-lg !font-medium text-foreground">{$ui("Password reset requests")}</h2>
          <p className="text-sm text-muted-foreground">{$ui("Approve a request to let the user set a new password.")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="mr-2 text-sm tabular-nums text-muted-foreground">
            {filtered.length === 1 ? $ui("1 request") : $ui("{{value0}} requests", { value0: filtered.length })}
          </span>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[8px] border border-border bg-background px-4 text-sm font-medium text-foreground hover:bg-accent disabled:cursor-wait disabled:opacity-50"
          >
            <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} strokeWidth={1.5} aria-hidden />
            {$ui("Refresh")}
          </button>
          <PasswordResetExportMenu requests={filtered} />
        </div>
      </div>

      <div className="border-b border-border p-4 sm:px-6">
        <PasswordResetFiltersBar filters={filters} onChange={changeFilters} />
      </div>

      {loading && (
        <div className="animate-pulse space-y-3 p-4 sm:px-6" aria-busy="true">
          {[0, 1, 2].map((key) => <div key={key} className="h-14 rounded-[8px] bg-muted" />)}
        </div>
      )}

      {!loading && pageRows.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-12 text-center">
          <Inbox className="size-9 text-muted-foreground" strokeWidth={1.5} aria-hidden />
          <p className="text-sm text-muted-foreground">{$ui("No password reset requests found")}</p>
          {hasFilters && (
            <button type="button" onClick={() => changeFilters(NO_FILTERS)} className="cursor-pointer text-sm font-medium text-primary hover:underline">
              {$ui("Clear filters")}
            </button>
          )}
        </div>
      )}

      {!loading && pageRows.length > 0 && (
        <RequestTable rows={pageRows} actingResetId={actingResetId} {...actions} />
      )}

      {!loading && filtered.length > 0 && (
        <div className="border-t border-border p-4 pb-16 sm:px-6">
          <TablePagination
            page={currentPage}
            totalPages={totalPages}
            pageSize={pageSize}
            onPage={setPage}
            onPageSize={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        </div>
      )}
    </section>
  );
});

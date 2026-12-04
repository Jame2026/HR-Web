import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useMemo, useState } from "react";
import type { PasswordResetRequest } from "../types";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { Button } from "@/shared/components/ui/button";
import { PasswordResetFiltersBar } from "./passwordResets/PasswordResetFiltersBar";
import { PasswordResetExportMenu } from "./passwordResets/PasswordResetExportMenu";
import {
  applyResetFilters, getResetContact,
  RESET_PAGE_SIZE, type ResetFilters,
} from "./passwordResets/passwordResetTabUtils";

interface PasswordResetsTabProps {
  passwordResetRequests: PasswordResetRequest[];
  actingResetId: string | null;
  onRefresh: () => void;
  onDeleteRequest: (request: PasswordResetRequest) => void;
  onPasswordResetAction: (requestId: string, action: "approve" | "reject") => void;
}

const formatDateTime = (value?: string | null): string => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
};

export const PasswordResetsTab = memo(function PasswordResetsTab({
  passwordResetRequests,
  actingResetId,
  onRefresh,
  onDeleteRequest,
  onPasswordResetAction,
}: PasswordResetsTabProps) {
  const $ui = useAppUiText();
  const [filters, setFilters] = useState<ResetFilters>({ status: "all", query: "", type: "all", date: "all" });
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => applyResetFilters(passwordResetRequests, filters), [passwordResetRequests, filters]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / RESET_PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * RESET_PAGE_SIZE;
  const pageRows = filtered.slice(startIndex, startIndex + RESET_PAGE_SIZE);
  const showingFrom = filtered.length === 0 ? 0 : startIndex + 1;
  const showingTo = Math.min(startIndex + RESET_PAGE_SIZE, filtered.length);

  const handleFiltersChange = (next: ResetFilters) => {
    setFilters(next);
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <section aria-label={$ui("Password Reset Requests")} className="rounded-xl border border-border bg-card shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-4 sm:px-5">
          <div>
            <h2 className="text-sm font-semibold text-foreground">{$ui("Password Reset Requests")}</h2>
            <p className="text-xs text-muted-foreground">{$ui("Approve a request to let the user set a new password.")}</p>
          </div>
          <div className="flex items-center gap-3">
            <p className="text-xs font-medium text-muted-foreground tabular-nums">{$ui("{{count}} requests", { count: filtered.length })}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRefresh}
              className="gap-1.5 rounded-[8px]"
            >
              <i className="ri-refresh-line text-xs" aria-hidden="true" />
              {$ui("Refresh")}
            </Button>
          </div>
        </div>
        <PasswordResetFiltersBar
          filters={filters}
          onChange={handleFiltersChange}
          endSlot={<PasswordResetExportMenu requests={filtered} />}
        />
      </section>

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        {pageRows.length === 0 ? (
          <div className="p-10 text-center text-muted-foreground">
            <i className="ri-lock-password-line text-3xl" aria-hidden="true" />
            <p className="text-sm mt-2">{$ui("No requests match your filters.")}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-b border-border bg-muted/50 text-xs font-medium text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3">{$ui("User")}</th>
                  <th scope="col" className="px-4 py-3">{$ui("Status")}</th>
                  <th scope="col" className="px-4 py-3">{$ui("Requested")}</th>
                  <th scope="col" className="px-4 py-3">{$ui("Acted")}</th>
                  <th scope="col" className="px-4 py-3 text-right"><span className="sr-only">{$ui("Actions")}</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pageRows.map((request) => {
                  const contact = getResetContact(request);
                  const isActing = actingResetId === request.id;
                  return (
                    <tr key={request.id} className="hover:bg-accent/60 transition-colors">
                      <td className="px-4 py-3">
                        <p className="text-sm font-bold text-foreground">{contact.display}</p>
                        <p className="text-xs text-muted-foreground">{$ui(contact.isPhone ? "Phone" : "Email")}</p>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={request.status} label={$ui(request.status.charAt(0).toUpperCase() + request.status.slice(1))} size="sm" />
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{formatDateTime(request.requested_at)}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{formatDateTime(request.acted_at)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          {request.status === "pending" && (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                disabled={isActing}
                                onClick={() => onPasswordResetAction(request.id, "approve")}
                                className="rounded-[8px] px-3 font-semibold"
                              >
                                {isActing ? $ui("Working...") : $ui("Approve")}
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={isActing}
                                onClick={() => onPasswordResetAction(request.id, "reject")}
                                className="rounded-[8px] border-destructive/40 px-3 font-semibold text-destructive hover:bg-destructive/10 hover:text-destructive"
                              >
                                {$ui("Reject")}
                              </Button>
                            </>
                          )}
                          {request.status === "approved" && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isActing}
                              onClick={() => onPasswordResetAction(request.id, "approve")}
                              className="rounded-[8px] px-3 font-semibold"
                            >
                              {isActing ? $ui("Working...") : $ui("Resend")}
                            </Button>
                          )}
                          {request.status !== "pending" && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isActing}
                              onClick={() => onDeleteRequest(request)}
                              title={$ui("Move to Recycle Bin")}
                              className="rounded-[8px] px-3 font-semibold text-muted-foreground hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                            >
                              {$ui("Delete")}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3">
          <p className="text-xs text-muted-foreground tabular-nums">
            {$ui("Showing {{start}}–{{end}} of {{total}} requests", { start: showingFrom, end: showingTo, total: filtered.length })}
          </p>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPage(currentPage - 1)}
              disabled={currentPage <= 1}
              className="rounded-[8px] font-semibold"
            >
              ‹ {$ui("Prev")}
            </Button>
            <span className="px-2 text-xs font-bold text-foreground tabular-nums">{currentPage}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPage(currentPage + 1)}
              disabled={currentPage >= totalPages}
              className="rounded-[8px] font-semibold"
            >
              {$ui("Next")} ›
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
});

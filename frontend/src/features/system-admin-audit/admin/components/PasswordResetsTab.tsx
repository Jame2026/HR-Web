import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { PasswordResetRequest } from "../types";
import { isPhoneSyntheticEmail, syntheticEmailToPhone, formatDisplayPhone } from "@/lib/phoneUtils";

interface PasswordResetsTabProps {
  passwordResetRequests: PasswordResetRequest[];
  actingResetId: string | null;
  onRefresh: () => void;
  onDeleteRequest: (request: PasswordResetRequest) => void;
  onPasswordResetAction: (requestId: string, action: "approve" | "reject") => void;
}

export const PasswordResetsTab = memo(function PasswordResetsTab({
  passwordResetRequests,
  actingResetId,
  onRefresh,
  onDeleteRequest,
  onPasswordResetAction,
}: PasswordResetsTabProps) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold text-foreground">{$ui("Password Reset Requests")}</p>
          <p className="text-xs text-muted-foreground">{$ui("Approve a request to let the user set a new password.")}</p>
        </div>
        <button
          onClick={onRefresh}
          className="flex items-center gap-2 px-3 py-2 bg-white border border-border text-foreground rounded-xl text-xs font-bold hover:bg-accent cursor-pointer transition-colors shadow-2xs"
        >
          <i className="ri-refresh-line" />{$ui("Refresh")}</button>
      </div>

      <div className="bg-white border border-border rounded-2xl overflow-hidden shadow-2xs">
        {passwordResetRequests.length === 0 ? (
          <div className="p-10 text-center text-muted-foreground">
            <i className="ri-lock-password-line text-3xl" />
            <p className="text-sm mt-2">{$ui("No password reset requests yet.")}</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {passwordResetRequests.map((request) => {
              const isPending = request.status === "pending";
              const isActing = actingResetId === request.id;
              const isPhone = isPhoneSyntheticEmail(request.email);
              const displayContact = isPhone
                ? `${formatDisplayPhone(syntheticEmailToPhone(request.email))} (Phone Account)`
                : request.email;

              return (
                <div key={request.id} className="p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3 hover:bg-accent transition-colors">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-bold text-foreground">{displayContact}</p>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          request.status === "pending"
                            ? "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60"
                            : request.status === "approved"
                            ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60"
                            : "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60"
                        }`}
                      >
                        {request.status}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">{$ui("Requested")}{new Date(request.requested_at).toLocaleString()}
                      {request.acted_at ? $ui("· Acted {{value0}}", { value0: (new Date(request.acted_at).toLocaleString()) }) : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isActing}
                      onClick={() => onDeleteRequest(request)}
                      title={$ui("Move to Recycle Bin")}
                      className="px-3 py-2 rounded-xl border border-border text-muted-foreground text-xs font-bold hover:bg-red-50 dark:hover:bg-rose-950/40 hover:text-red-600 dark:hover:text-rose-400 hover:border-red-200 dark:hover:border-rose-800/60 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
                    >
                      <i className="ri-delete-bin-line" />
                    </button>
                    <button
                      type="button"
                      disabled={!isPending || isActing}
                      onClick={() => onPasswordResetAction(request.id, "reject")}
                      className="px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs font-bold hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
                    >{$ui("Reject")}</button>
                    <button
                      type="button"
                      disabled={!isPending || isActing}
                      onClick={() => onPasswordResetAction(request.id, "approve")}
                      className="px-3 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:bg-[#1F336A] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors shadow-2xs"
                    >
                      {isActing ? $ui("Working...") : isPhone ? $ui("Approve Request") : $ui("Approve & Send Link")}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
});

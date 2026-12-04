import { useState } from "react";
import { ArrowLeftIcon, SparklesIcon } from "@heroicons/react/24/outline";
import { useUiText } from "@/hooks/useUiText";
import { usePermissions } from "@/features/auth";
import { ActiveRequestCard } from "./ActiveRequestCard";
import { ComingSoonRow } from "./ComingSoonRow";
import {
  ACTIVE_REQUESTS,
  UPCOMING_REQUESTS,
  type RequestTypeId,
  type UpcomingRequestOption,
} from "./requestTypes";

interface NewRequestScreenProps {
  annualLeaveBalance: number;
  pendingCount: number;
  onBack: () => void;
  onSelectRequest: (id: RequestTypeId) => void;
}

export function NewRequestScreen({
  annualLeaveBalance,
  pendingCount,
  onBack,
  onSelectRequest,
}: NewRequestScreenProps) {
  const $ui = useUiText();
  const { can } = usePermissions();
  const [notifiedIds, setNotifiedIds] = useState<Record<string, boolean>>({});

  const activeRequests = ACTIVE_REQUESTS.filter((option) => can(option.module));
  const upcomingRequests = UPCOMING_REQUESTS.filter(
    (option) => !option.module || can(option.module)
  );

  const toggleNotify = (id: UpcomingRequestOption["id"]) =>
    setNotifiedIds((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <div className="mx-auto min-h-screen w-full max-w-md bg-slate-50 px-5 pt-4 pb-10 text-slate-900 dark:bg-slate-950 dark:text-slate-50">
      {/* Top bar */}
      <header className="flex items-center justify-between py-2">
        <button
          type="button"
          onClick={onBack}
          aria-label={$ui("Back")}
          title={$ui("Back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200/80 bg-white text-slate-700 shadow-xs transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 active:scale-95 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <ArrowLeftIcon aria-hidden="true" className="h-5 w-5" />
        </button>
        <span className="text-base font-semibold tracking-tight">{$ui("New Request")}</span>
        <div aria-hidden="true" className="h-10 w-10" />
      </header>

      {/* Hero */}
      <section className="mt-5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          {$ui("What do you need approved?")}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {$ui("Choose a request type to submit to your manager.")}
        </p>
      </section>

      {/* Context summary */}
      <section className="mt-5 flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-400">
            <SparklesIcon aria-hidden="true" className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">
              {$ui("Annual Leave Balance")}
            </p>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              {annualLeaveBalance} {$ui("days available")}
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          {pendingCount} {$ui("pending")}
        </span>
      </section>

      {/* Available now */}
      {activeRequests.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            {$ui("Available Now")}
          </h2>
          <div className="grid grid-cols-2 gap-3.5">
            {activeRequests.map((option) => (
              <ActiveRequestCard
                key={option.id}
                option={option}
                badgeText={
                  option.id === "leave"
                    ? `${annualLeaveBalance} ${$ui("days left")}`
                    : $ui(option.badgeText)
                }
                onSelect={onSelectRequest}
              />
            ))}
          </div>
        </section>
      )}

      {/* Coming soon */}
      {upcomingRequests.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            {$ui("Coming Soon")}
          </h2>
          <div className="space-y-3">
            {upcomingRequests.map((option) => (
              <ComingSoonRow
                key={option.id}
                option={option}
                isNotified={Boolean(notifiedIds[option.id])}
                onToggleNotify={toggleNotify}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

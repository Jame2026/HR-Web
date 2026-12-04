export function NewRequestSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="mx-auto min-h-screen w-full max-w-md animate-pulse bg-slate-50 px-5 pt-4 pb-10 dark:bg-slate-950"
    >
      {/* Top bar */}
      <div className="flex items-center justify-between py-3">
        <div className="h-10 w-10 rounded-full bg-slate-200 dark:bg-slate-800" />
        <div className="h-5 w-28 rounded-md bg-slate-200 dark:bg-slate-800" />
        <div className="h-10 w-10" />
      </div>

      {/* Hero */}
      <div className="mt-5 space-y-2.5">
        <div className="h-7 w-3/4 rounded-lg bg-slate-200 dark:bg-slate-800" />
        <div className="h-4 w-1/2 rounded-md bg-slate-200 dark:bg-slate-800" />
      </div>

      {/* Context summary banner */}
      <div className="mt-5 h-[68px] w-full rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex h-full items-center gap-3 px-4">
          <div className="h-9 w-9 rounded-xl bg-slate-200 dark:bg-slate-800" />
          <div className="space-y-2">
            <div className="h-3 w-28 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-4 w-32 rounded bg-slate-200 dark:bg-slate-800" />
          </div>
        </div>
      </div>

      {/* Available Now */}
      <div className="mt-6">
        <div className="mb-3 h-3.5 w-24 rounded bg-slate-200 dark:bg-slate-800" />
        <div className="grid grid-cols-2 gap-3.5">
          <div className="h-44 rounded-3xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900" />
          <div className="h-44 rounded-3xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900" />
        </div>
      </div>

      {/* Coming Soon */}
      <div className="mt-8 space-y-3">
        <div className="h-3.5 w-24 rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-[72px] w-full rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900" />
        <div className="h-[72px] w-full rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900" />
      </div>
    </div>
  );
}

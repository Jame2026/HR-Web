import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { CacheStatus } from "../../hooks/useCacheSettings";

interface CacheOverviewCardProps {
  status: CacheStatus;
  toggling: boolean;
  clearing: boolean;
  benchmarking: boolean;
  toggleCache: (enabled: boolean) => Promise<void>;
  clearCache: () => Promise<void>;
  runBenchmark: () => Promise<void>;
  isEditingConnection: boolean;
  setIsEditingConnection: (isEditing: boolean) => void;
  loadStatus: () => Promise<void>;
}

export const CacheOverviewCard: React.FC<CacheOverviewCardProps> = ({
  status,
  toggling,
  clearing,
  benchmarking,
  toggleCache,
  clearCache,
  runBenchmark,
  isEditingConnection,
  setIsEditingConnection,
  loadStatus,
}) => {
  const $ui = useAppUiText();
  const shortProviderName = status.provider.includes("Upstash")
    ? "Upstash (AWS)"
    : status.provider.includes("Embedded")
    ? "Local (Node)"
    : status.provider;

  return (
    <div className="bg-white rounded-2xl border border-border p-5 sm:p-6 shadow-xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-primary dark:text-blue-400 flex items-center justify-center font-bold shrink-0">
            <i className="ri-flashlight-line text-xl" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-foreground">{$ui("Global Redis Cache")}</h3>
              <span
                className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1.5 ${
                  status.connected
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60"
                    : "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/60"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    status.connected ? "bg-emerald-500 animate-pulse" : "bg-amber-500"
                  }`}
                />
                {status.connected ? $ui("Connected") : $ui("In-Memory Fallback")}
              </span>
            </div>
          </div>
        </div>

        {/* Master Switch */}
        <div className="flex items-center gap-3 self-start sm:self-auto">
          <span className="text-xs font-semibold text-foreground">
            {status.enabled ? $ui("Active") : $ui("Disabled")}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={status.enabled}
            disabled={toggling}
            onClick={() => toggleCache(!status.enabled)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50 ${
              status.enabled ? "bg-emerald-600" : "bg-gray-300 dark:bg-slate-700"
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                status.enabled ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>
      </div>

      {/* Metrics Block: 4 Proportional Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-3.5 rounded-xl bg-muted border border-border">
          <p className="text-[11px] font-medium text-muted-foreground">{$ui("Cluster")}</p>
          <p className="text-sm font-bold text-foreground mt-1">
            {shortProviderName}
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-muted border border-border">
          <p className="text-[11px] font-medium text-muted-foreground">{$ui("Latency")}</p>
          <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            {status.latencyMs > 0 ? $ui("{{value0}} ms", { value0: (status.latencyMs) }) : $ui("< 2 ms")}
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-muted border border-border">
          <p className="text-[11px] font-medium text-muted-foreground">{$ui("RAM Items")}</p>
          <p className="text-sm font-bold text-foreground mt-1">
            {status.l1CachedItems}
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-muted border border-border">
          <p className="text-[11px] font-medium text-muted-foreground">{$ui("Cluster Sync")}</p>
          <p className="text-sm font-bold text-indigo-600 dark:text-indigo-400 mt-1">
            {status.clusterPubSub ? $ui("Active") : $ui("Local")}
          </p>
        </div>
      </div>

      {/* Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            disabled={clearing}
            onClick={clearCache}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-900/50 border border-rose-200/80 dark:border-rose-900/60 transition-colors cursor-pointer disabled:opacity-50"
          >
            {clearing ? (
              <div className="w-3.5 h-3.5 border-2 border-rose-600 border-t-transparent rounded-full animate-spin" />
            ) : (
              <i className="ri-delete-bin-line text-sm" />
            )}
            <span>{$ui("Purge Cache")}</span>
          </button>

          <button
            type="button"
            disabled={benchmarking}
            onClick={runBenchmark}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-muted text-foreground hover:bg-accent dark:text-slate-200 dark:hover:bg-slate-700 border border-border transition-colors cursor-pointer disabled:opacity-50"
          >
            {benchmarking ? (
              <div className="w-3.5 h-3.5 border-2 border-gray-600 border-t-transparent rounded-full animate-spin" />
            ) : (
              <i className="ri-speed-line text-sm" />
            )}
            <span>{$ui("Run Benchmark")}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsEditingConnection(!isEditingConnection)}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-border bg-white text-foreground hover:bg-accent transition-colors cursor-pointer"
          >
            <i className={isEditingConnection ? "ri-close-line text-sm" : "ri-settings-4-line text-sm"} />
            <span>{isEditingConnection ? $ui("Close Settings") : $ui("Configure Redis")}</span>
          </button>

          <button
            type="button"
            onClick={loadStatus}
            title={$ui("Refresh")}
            className="p-2 text-xs font-medium text-muted-foreground hover:text-foreground dark:hover:text-slate-300 rounded-lg hover:bg-accent transition-colors cursor-pointer"
          >
            <i className="ri-refresh-line text-sm" />
          </button>
        </div>
      </div>
    </div>
  );
};

import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";

interface CacheConnectionFormProps {
  inputUrl: string;
  setInputUrl: (url: string) => void;
  inputTls: boolean;
  setInputTls: (tls: boolean) => void;
  showPassword: boolean;
  setShowPassword: (show: boolean) => void;
  testResult: { ok: boolean; latencyMs?: number; error?: string } | null;
  setTestResult: (res: { ok: boolean; latencyMs?: number; error?: string } | null) => void;
  testingConnection: boolean;
  savingConfig: boolean;
  handleTest: () => Promise<void>;
  handleSave: () => Promise<void>;
  endpoint: string;
}

export const CacheConnectionForm: React.FC<CacheConnectionFormProps> = ({
  inputUrl,
  setInputUrl,
  inputTls,
  setInputTls,
  showPassword,
  setShowPassword,
  testResult,
  setTestResult,
  testingConnection,
  savingConfig,
  handleTest,
  handleSave,
  endpoint,
}) => {
  const $ui = useAppUiText();
  return (
    <div className="bg-white rounded-2xl border border-border p-5 sm:p-6 shadow-xs space-y-4 animate-in fade-in duration-150">
      <div className="flex items-center justify-between pb-3 border-b border-border">
        <div className="flex items-center gap-2">
          <i className="ri-server-line text-primary dark:text-blue-400 text-base" />
          <h4 className="text-xs font-bold text-foreground uppercase tracking-wider">{$ui("Connection Settings")}</h4>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setInputUrl("rediss://default:YOUR_PASSWORD@moved-redfish-212207.upstash.io:6379");
              setInputTls(true);
            }}
            className="text-[11px] font-medium px-2.5 py-1 rounded-lg border border-border bg-muted text-foreground hover:border-gray-400 cursor-pointer"
          >{$ui("Upstash")}</button>
          <button
            type="button"
            onClick={() => {
              setInputUrl("redis://127.0.0.1:6379");
              setInputTls(false);
            }}
            className="text-[11px] font-medium px-2.5 py-1 rounded-lg border border-border bg-muted text-foreground hover:border-gray-400 cursor-pointer"
          >{$ui("Local")}</button>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="relative">
          <input
            type={showPassword ? "text" : "password"}
            value={inputUrl}
            onChange={(e) => {
              setInputUrl(e.target.value);
              setTestResult(null);
            }}
            placeholder={$ui("rediss://default:password@host:6379")}
            className="w-full font-mono text-xs px-3.5 py-2.5 pr-10 rounded-xl border border-border bg-white text-foreground placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground dark:hover:text-slate-300 cursor-pointer"
          >
            <i className={showPassword ? "ri-eye-off-line text-sm" : "ri-eye-line text-sm"} />
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={inputTls}
            onChange={(e) => setInputTls(e.target.checked)}
            className="w-3.5 h-3.5 rounded border-input text-primary focus:ring-primary"
          />
          <span className="text-xs text-foreground font-medium">{$ui("Enforce TLS (")}<code className="font-mono text-[11px]">{$ui("rediss://")}</code>)
          </span>
        </label>

        <span className="text-[11px] text-muted-foreground font-mono truncate max-w-[280px]">
          {endpoint}
        </span>
      </div>

      {testResult && (
        <div
          className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
            testResult.ok
              ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60"
              : "bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60"
          }`}
        >
          <i className={testResult.ok ? "ri-checkbox-circle-line text-sm text-emerald-600" : "ri-error-warning-line text-sm text-rose-600"} />
          <span>
            {testResult.ok
              ? $ui("Connected successfully ({{value0}}ms).", { value0: (testResult.latencyMs) })
              : $ui("Failed: {{value0}}", { value0: (testResult.error || "Cannot reach host") })}
          </span>
        </div>
      )}

      <div className="flex items-center justify-between pt-2">
        <button
          type="button"
          disabled={testingConnection || !inputUrl.trim()}
          onClick={handleTest}
          className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-border bg-muted text-foreground hover:bg-accent transition-colors disabled:opacity-50 cursor-pointer"
        >
          {testingConnection ? (
            <div className="w-3 h-3 border-2 border-gray-600 border-t-transparent rounded-full animate-spin" />
          ) : (
            <i className="ri-radar-line text-xs" />
          )}
          <span>{$ui("Test")}</span>
        </button>

        <button
          type="button"
          disabled={savingConfig || !inputUrl.trim()}
          onClick={handleSave}
          className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-primary dark:bg-blue-600 text-primary-foreground hover:bg-[#1e3066] dark:hover:bg-blue-700 transition-colors disabled:opacity-50 cursor-pointer shadow-xs"
        >
          {savingConfig ? (
            <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            <i className="ri-save-line text-xs" />
          )}
          <span>{$ui("Save & Connect")}</span>
        </button>
      </div>
    </div>
  );
};

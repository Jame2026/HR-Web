import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { INTEGRATIONS } from "../constants";

export function IntegrationsSection() {
  const $ui = useAppUiText();
  return (
    <div className="space-y-6">
      {/* Standard System Integrations List */}
      <div className="space-y-4">
        <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">{$ui("External Services & Webhooks")}</h4>
        {INTEGRATIONS.map((int) => (
          <div
            key={int.name}
            className="border border-border rounded-xl p-5 flex items-center justify-between dark:bg-slate-900/60 bg-white"
          >
            <div>
              <div className="flex items-center gap-2">
                <p className="text-[14px] font-semibold text-foreground">
                  {int.name}
                </p>
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                    int.connected
                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border dark:border-emerald-800/60"
                      : "bg-muted text-muted-foreground dark:bg-slate-800 dark:text-muted-foreground"
                  }`}
                >
                  {int.connected ? $ui("Connected") : $ui("Disconnected")}
                </span>
              </div>
              <p className="text-[12px] text-muted-foreground">{int.desc}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Last sync:")}{int.lastSync}
              </p>
            </div>
            <button
              className={`px-3 py-1.5 text-[11px] font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                int.connected
                  ? "border-border text-foreground hover:bg-accent"
                  : "border-primary dark:border-blue-500 text-primary dark:text-sky-300 hover:bg-primary/5 dark:hover:bg-blue-950/40"
              }`}
            >
              {int.connected ? $ui("Configure") : $ui("Connect")}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

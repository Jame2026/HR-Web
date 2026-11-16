import { useUiText } from "@/hooks/useUiText";
import { SELF_SERVICE_TABS } from "../constants";

interface Props {
  activeTab: string;
  onTabChange: (tab: string) => void;
}

export function TabsNav({ activeTab, onTabChange }: Props) {
  const tx = useUiText();
  return (
    <nav aria-label={tx("Employee Self-Service")}>
      <label className="block sm:hidden">
        <span className="sr-only">{tx("Employee Self-Service")}</span>
        <select
          value={activeTab}
          onChange={(event) => onTabChange(event.target.value)}
          className="min-h-11 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {SELF_SERVICE_TABS.map((tab) => <option key={tab.id} value={tab.id}>{tx(tab.label)}</option>)}
        </select>
      </label>
      <div className="hidden sm:grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-1 rounded-xl border border-border bg-muted/60 p-1.5">
        {SELF_SERVICE_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onTabChange(tab.id)}
            aria-pressed={activeTab === tab.id}
            aria-controls="self-service-content"
            className={`flex min-h-11 min-w-0 items-center justify-center gap-2 whitespace-normal break-words rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${activeTab === tab.id ? "bg-card text-primary shadow-sm ring-1 ring-border" : "text-muted-foreground hover:bg-card/60 hover:text-foreground"}`}
          >
            <i aria-hidden="true" className={`${tab.icon} text-lg`} />
            {tx(tab.label)}
          </button>
        ))}
      </div>
    </nav>
  );
}

import { useUiText } from "@/hooks/useUiText";
import { SELF_SERVICE_TABS } from "../constants";

interface Props {
  activeTab: string;
  onTabChange: (tab: string) => void;
}

export function TabsNav({ activeTab, onTabChange }: Props) {
  const tx = useUiText();
  return (
    <nav aria-label={tx("Employee Self-Service")} className="hidden md:block">
      <div className="grid grid-cols-1 gap-1.5 rounded-xl border border-border bg-muted/60 p-1.5 sm:grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] sm:gap-1">
        {SELF_SERVICE_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onTabChange(tab.id)}
            aria-pressed={activeTab === tab.id}
            aria-controls="self-service-content"
            className={`${tab.id === "daily-report" ? "hidden md:flex" : "flex"} min-h-11 min-w-0 items-center justify-start gap-2.5 whitespace-normal break-words rounded-lg px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:justify-center sm:gap-2 sm:px-3 ${activeTab === tab.id ? "bg-card text-primary shadow-sm ring-1 ring-border" : "text-muted-foreground hover:bg-card/60 hover:text-foreground"}`}
          >
            <i aria-hidden="true" className={`${tab.icon} text-lg`} />
            {tx(tab.label)}
          </button>
        ))}
      </div>
    </nav>
  );
}

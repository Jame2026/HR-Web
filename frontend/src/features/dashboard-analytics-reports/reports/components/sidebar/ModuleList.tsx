import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { MODULES } from "../../constants";

interface ModuleListProps {
  activeModule: string;
  setActiveModule: (id: string) => void;
}

export function ModuleList({ activeModule, setActiveModule }: ModuleListProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white border border-border rounded-xl p-4">
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">{$ui("Select Report Type")}</p>
      <div className="space-y-2">
        {MODULES.map((m) => (
          <button
            key={m.id}
            onClick={() => setActiveModule(m.id)}
            className={`w-full flex items-start gap-3 p-3 rounded-lg border text-left transition-all cursor-pointer ${activeModule === m.id ? `${m.color} border-current` : "border-transparent hover:bg-accent text-foreground"
              }`}
          >
            <div className={`w-8 h-8 flex items-center justify-center rounded-lg shrink-0 ${activeModule === m.id ? "bg-current/10" : "bg-muted"}`}>
              <i className={`${m.icon} text-sm ${activeModule === m.id ? "" : "text-muted-foreground"}`} />
            </div>
            <div>
              <p className="text-sm font-semibold leading-tight">{$ui(m.label)}</p>
              <p className="text-[11px] opacity-70 mt-0.5 leading-snug">{m.desc}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

import { useUiText } from "@/hooks/useUiText";

const LEGEND = [
  { key: "S", label: "Scheduled", className: "bg-primary text-primary-foreground" },
  { key: "C", label: "Clocked", className: "bg-primary/10 text-primary ring-1 ring-inset ring-primary/40" },
  { key: "L", label: "Deficit", className: "bg-primary text-primary-foreground" },
  { key: "O", label: "OFF", className: "bg-[#1E293B] text-white" },
];

export function TimeSheetLegend() {
  const $ui = useUiText();
  return (
    <div className="flex flex-wrap items-center gap-1.5 select-none">
      {LEGEND.map((item) => (
        <span
          key={item.key}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-bold text-foreground"
        >
          <span
            aria-hidden="true"
            className={`flex size-3.5 items-center justify-center rounded-[3px] text-[8px] font-bold leading-none ${item.className}`}
          >
            {item.key}
          </span>
          {$ui(item.label)}
        </span>
      ))}
    </div>
  );
}

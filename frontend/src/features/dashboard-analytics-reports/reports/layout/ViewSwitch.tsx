import { useUiText as useAppUiText } from "@/hooks/useUiText";

export function ViewSwitch({ views, value, onChange }: Readonly<{
  views: readonly (readonly [string, string])[];
  value: string;
  onChange: (view: string) => void;
}>) {
  const $ui = useAppUiText();
  return (
    <div className="flex gap-2" role="group" aria-label={$ui("View")}>
      {views.map(([view, label]) => (
        <button key={view} type="button" aria-pressed={view === value} onClick={() => onChange(view)}
          className={`h-11 rounded-lg border px-5 text-sm font-semibold ${view === value ? "border-indigo-600 bg-indigo-600 text-white" : "border-gray-300 bg-white"}`}>
          {$ui(label)}
        </button>
      ))}
    </div>
  );
}

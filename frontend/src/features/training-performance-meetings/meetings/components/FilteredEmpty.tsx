import { useUiText } from "@/hooks/useUiText";

export function FilteredEmpty({ message, onClear }: Readonly<{ message: string; onClear: () => void }>) {
  const $ui = useUiText();
  return (
    <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-border bg-white p-4 text-sm text-muted-foreground" role="status">
      <span>{$ui(message)}</span>
      <button type="button" className="h-9 rounded-xl border border-border px-3 font-semibold text-foreground hover:bg-accent" onClick={onClear}>
        {$ui("Clear filters")}
      </button>
    </div>
  );
}

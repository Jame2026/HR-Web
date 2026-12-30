import { useUiText } from "@/hooks/useUiText";
import { catalogStyles } from "./styles";

export function CatalogSkeleton() {
  const $ui = useUiText();
  return (
    <div role="status" aria-label={$ui("Loading courses")} className={catalogStyles.grid}>
      {[0, 1, 2, 3, 4, 5].map((item) => (
        <div key={item} className={`${catalogStyles.card} animate-pulse overflow-hidden`}>
          <div className="aspect-[16/9] bg-[#F3F5FA] dark:bg-slate-800" />
          <div className="space-y-3 p-4">
            <div className="h-4 w-3/4 rounded bg-[#E4E7F0] dark:bg-slate-700" />
            <div className="h-3 w-1/2 rounded bg-[#E4E7F0] dark:bg-slate-700" />
            <div className="h-2 rounded-full bg-[#E4E7F0] dark:bg-slate-700" />
          </div>
        </div>
      ))}
    </div>
  );
}

interface CatalogMessageProps {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  tone?: "default" | "error";
}

/** Error, empty and no-results states. */
export function CatalogMessage({ title, actionLabel, onAction, tone = "default" }: CatalogMessageProps) {
  return (
    <div role={tone === "error" ? "alert" : undefined} className={`${catalogStyles.card} flex flex-col items-center gap-4 px-4 py-16 text-center`}>
      <p className={`text-base font-semibold ${tone === "error" ? "text-[#B3204F]" : catalogStyles.text}`}>{title}</p>
      {actionLabel && onAction && (
        <button type="button" onClick={onAction} className={catalogStyles.primaryButton}>{actionLabel}</button>
      )}
    </div>
  );
}

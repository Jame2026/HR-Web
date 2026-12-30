import { useUiText } from "@/hooks/useUiText";
import { catalogStyles } from "../catalog/styles";

export function CourseSkeleton() {
  const $ui = useUiText();
  const block = "rounded-2xl bg-[#F3F5FA] dark:bg-slate-800";
  return (
    <div role="status" aria-label={$ui("Loading...")} className="animate-pulse space-y-4">
      <div className={`h-[170px] ${block}`} />
      <div className={`h-8 w-1/2 ${block}`} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className={`h-72 ${block}`} />
        <div className={`h-72 ${block}`} />
      </div>
    </div>
  );
}

export function CourseLoadError({ notFound, onRetry }: { notFound: boolean; onRetry: () => void }) {
  const $ui = useUiText();
  return (
    <div role="alert" className={`space-y-3 p-8 text-center ${catalogStyles.card}`}>
      <p className={`text-base font-semibold ${catalogStyles.text}`}>
        {notFound ? $ui("Course not found.") : $ui("Could not load the course.")}
      </p>
      {!notFound && <button type="button" onClick={onRetry} className={catalogStyles.secondaryButton}>{$ui("Retry")}</button>}
    </div>
  );
}

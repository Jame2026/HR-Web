import { useUiText as useAppUiText } from "@/hooks/useUiText";
const SkeletonBlock = ({ className }: { readonly className: string }) => (
  <div className={`animate-pulse rounded-lg bg-slate-200/80 ${className}`} />
);

/** A neutral page layout shown while a route's code-split bundle is loading. */
export default function PageLoadingSkeleton() {
  const $ui = useAppUiText();
  return (
    <main
      className="w-full p-4 sm:p-6 lg:p-8"
      aria-busy="true"
    >
      <div className="mx-auto max-w-screen-2xl space-y-6">
        <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-3">
            <SkeletonBlock className="h-7 w-48" />
            <SkeletonBlock className="h-4 w-72 max-w-full" />
          </div>
          <SkeletonBlock className="h-10 w-32" />
        </section>

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="space-y-4 rounded-xl border border-border bg-white p-5 shadow-sm">
              <SkeletonBlock className="h-4 w-24" />
              <SkeletonBlock className="h-8 w-16" />
              <SkeletonBlock className="h-3 w-full" />
            </div>
          ))}
        </section>

        <section className="overflow-hidden rounded-xl border border-border bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-border p-5">
            <SkeletonBlock className="h-5 w-36" />
            <SkeletonBlock className="h-8 w-24" />
          </div>
          <div className="space-y-4 p-5">
            {[0, 1, 2, 3, 4].map((item) => (
              <div key={item} className="grid grid-cols-5 gap-4">
                <SkeletonBlock className="col-span-2 h-5" />
                <SkeletonBlock className="h-5" />
                <SkeletonBlock className="h-5" />
                <SkeletonBlock className="h-5" />
              </div>
            ))}
          </div>
        </section>
      </div>
      <output className="sr-only">{$ui("Loading page content")}</output>
    </main>
  );
}

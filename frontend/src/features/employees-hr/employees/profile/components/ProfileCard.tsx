import type { ReactNode } from "react";

export const profileCardClass = "rounded-[11px] border border-border bg-card shadow-2xs";

export function ProfileCard({ title, icon, action, children }: Readonly<{ title: string; icon?: string; action?: ReactNode; children: ReactNode }>) {
  return (
    <section className={`${profileCardClass} p-4 sm:p-6`}>
      <header className="flex items-center justify-between gap-3 border-b border-border pb-3.5">
        <h2 className="flex items-center gap-2.5 text-base font-bold text-foreground">
          {icon && <i className={`${icon} text-lg text-blue-600 dark:text-blue-400`} aria-hidden="true" />}
          {title}
        </h2>
        {action}
      </header>
      {children}
    </section>
  );
}

export type ProfileField = Readonly<{ label: string; value?: string | number | null }>;

export function ProfileFields({ fields }: Readonly<{ fields: ProfileField[] }>) {
  return (
    <dl className="grid grid-cols-1 gap-x-5 gap-y-5 pt-5 min-[420px]:grid-cols-2 xl:grid-cols-3">
      {fields.map(({ label, value }) => (
        <div key={label} className="min-w-0">
          <dt className="text-[13px] text-muted-foreground">{label}</dt>
          <dd className="mt-1 text-sm font-semibold text-foreground [overflow-wrap:anywhere]">{value || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

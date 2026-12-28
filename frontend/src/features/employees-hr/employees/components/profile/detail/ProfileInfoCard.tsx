import type { ReactNode } from "react";
import { useUiText as useAppUiText } from "@/hooks/useUiText";

export interface ProfileInfoRow {
  label: string;
  value: ReactNode;
}

interface ProfileInfoCardProps {
  title: string;
  rows: ProfileInfoRow[];
  onEdit?: () => void;
  className?: string;
}

export function ProfileInfoCard({ title, rows, onEdit, className = "" }: Readonly<ProfileInfoCardProps>) {
  const $ui = useAppUiText();

  return (
    <section className={`rounded-xl border border-border bg-card p-5 ${className}`}>
      <div className="flex items-center justify-between gap-3 mb-2">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {onEdit && (
          <button type="button" onClick={onEdit} className="text-[13px] font-medium text-primary hover:underline cursor-pointer">
            {$ui("Edit")}
          </button>
        )}
      </div>
      <dl className="divide-y divide-border text-[13px]">
        {rows.map((row) => (
          <div key={row.label} className="grid grid-cols-[9rem_minmax(0,1fr)] gap-3 py-2.5">
            <dt className="text-muted-foreground">{row.label}</dt>
            <dd className="text-foreground break-words">
              {row.value || <span className="text-muted-foreground">{$ui("Not added")}</span>}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

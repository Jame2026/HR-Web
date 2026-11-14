import { memo, ReactNode } from "react";

interface EmptyStateProps {
  icon: string;
  title: string;
  description?: string;
  children?: ReactNode;
}

export const EmptyState = memo(function EmptyState({ icon, title, description, children }: EmptyStateProps) {
  return (
    <div className="text-center py-16 px-6 bg-white rounded-sm border border-border shadow-sm">
      <div className="w-12 h-12 rounded-sm bg-muted text-muted-foreground flex items-center justify-center text-2xl mx-auto mb-4">
        <i className={icon} />
      </div>
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      {description && <p className="text-xs text-muted-foreground mt-1.5 max-w-sm mx-auto leading-relaxed">{description}</p>}
      {children && <div className="flex items-center justify-center gap-2.5 mt-5">{children}</div>}
    </div>
  );
});

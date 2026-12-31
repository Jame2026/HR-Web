import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { ReactNode } from 'react';
import { Link } from 'react-router-dom';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  actionsClassName?: string;
  mobileActionsLabel?: string;
  breadcrumbs?: Array<{ label: string; href?: string }>;
  /** The line under the header. */
  divider?: boolean;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  actions,
  actionsClassName,
  mobileActionsLabel,
  breadcrumbs,
  divider = true,
}) => {
  const $ui = useAppUiText();
  return (
    <div data-motion="panel" className={`mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between ${divider ? "border-b border-border/70 pb-5" : ""}`}>
      <div>
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav aria-label={$ui("Breadcrumb")} className="mb-1.5 flex items-center gap-1.5 text-nav-breadcrumb text-muted-foreground">
            {breadcrumbs.map((crumb, idx) => (
              <React.Fragment key={idx}>
                {idx > 0 && <span aria-hidden="true">/</span>}
                {crumb.href ? (
                  <Link to={crumb.href} className="rounded-sm hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    {$ui(crumb.label)}
                  </Link>
                ) : (
                  <span aria-current="page" className="font-medium text-foreground">{$ui(crumb.label)}</span>
                )}
              </React.Fragment>
            ))}
          </nav>
        )}
        <h1 className="font-display text-page-title tracking-tight text-foreground">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1.5 max-w-3xl text-helper text-muted-foreground">{subtitle}</p>
        )}
      </div>

      {actions && (
        <div className={`flex flex-wrap items-center gap-2 ${mobileActionsLabel ? "w-full justify-between sm:w-auto sm:justify-start" : ""} ${actionsClassName ?? ""}`}>
          {mobileActionsLabel && <h2 className="text-sm font-semibold text-foreground sm:hidden">{mobileActionsLabel}</h2>}
          {actions}
        </div>
      )}
    </div>
  );
};

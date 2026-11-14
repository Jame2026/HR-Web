import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { UnityApp } from "../types";

interface AppInfoTabProps {
  app: UnityApp;
}

export const AppInfoTab = memo(function AppInfoTab({ app }: AppInfoTabProps) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-4 text-xs">
      <div className="p-4 bg-muted rounded-2xl border border-border space-y-3">
        {[
          { label: "Vendor", value: app.vendor },
          { label: "Version", value: app.version },
          {
            label: "Monthly Cost",
            value: app.monthly_cost > 0 ? `$${app.monthly_cost}/mo` : "Included / Free",
          },
          { label: "Status", value: app.status },
          {
            label: "Created",
            value: app.created_at
              ? new Date(app.created_at).toLocaleDateString()
              : "—",
          },
        ].map((item) => (
          <div key={item.label} className="flex justify-between items-center py-1">
            <span className="text-muted-foreground font-medium">{$ui(item.label)}</span>
            <span className="font-bold text-foreground capitalize">{item.value}</span>
          </div>
        ))}
      </div>

      <div>
        <p className="font-bold text-foreground mb-1.5">{$ui("Description")}</p>
        <p className="text-foreground leading-relaxed bg-muted p-3 rounded-xl border border-border">
          {app.description}
        </p>
      </div>

      <div className="space-y-2 pt-2">
        {app.integration_url && (
          <a
            href={app.integration_url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between p-3 rounded-xl border border-border hover:border-input transition-colors font-semibold text-primary hover:bg-accent group"
          >
            <span>{$ui("Open Application Workspace")}</span>
            <i className="ri-external-link-line group-hover:translate-x-0.5 transition-transform" />
          </a>
        )}

        {app.docs_url && (
          <a
            href={app.docs_url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between p-3 rounded-xl border border-border hover:border-input transition-colors font-semibold text-foreground hover:bg-accent group"
          >
            <span>{$ui("Integration Documentation")}</span>
            <i className="ri-book-open-line group-hover:translate-x-0.5 transition-transform" />
          </a>
        )}
      </div>
    </div>
  );
});

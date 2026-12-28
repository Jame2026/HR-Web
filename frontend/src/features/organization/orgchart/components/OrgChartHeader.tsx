import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, type ElementType } from "react";
import {
  ArrowPathIcon,
  ArrowsPointingInIcon,
  ArrowsPointingOutIcon,
  ListBulletIcon,
  ShareIcon,
  Squares2X2Icon,
} from "@heroicons/react/24/outline";
import type { OrgChartViewMode, Employee } from "../types";
import { OrgChartExportMenu } from "./OrgChartExportMenu";

interface OrgChartHeaderProps {
  viewMode: OrgChartViewMode;
  setViewMode: (mode: OrgChartViewMode) => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
  onRefresh?: () => void;
  branchName?: string;
  employees?: Employee[];
}

const VIEWS: { mode: OrgChartViewMode; label: string; icon: ElementType }[] = [
  { mode: "tree", label: "Tree Chart", icon: ShareIcon },
  { mode: "departments", label: "Departments", icon: Squares2X2Icon },
  { mode: "list", label: "Directory List", icon: ListBulletIcon },
];

const ICON_BUTTON =
  "flex size-9 cursor-pointer items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-accent";

function IconButton({ label, icon: Icon, onClick }: Readonly<{ label: string; icon: ElementType; onClick: () => void }>) {
  return (
    <button type="button" className={ICON_BUTTON} onClick={onClick} title={label} aria-label={label}>
      <Icon className="size-4" aria-hidden="true" />
    </button>
  );
}

export const OrgChartHeader = memo(function OrgChartHeader({
  viewMode,
  setViewMode,
  onExpandAll,
  onCollapseAll,
  onRefresh,
  branchName,
  employees = [],
}: OrgChartHeaderProps) {
  const $ui = useAppUiText();

  return (
    <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">{$ui("Organization Chart")}</h1>
        <p className="mt-0.5 text-xs text-muted-foreground">{$ui("Interactive corporate reporting structure")}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-md border border-border bg-card p-0.5">
          {VIEWS.map(({ mode, label, icon: Icon }) => (
            <button
              key={mode}
              type="button"
              onClick={() => setViewMode(mode)}
              title={$ui(label)}
              aria-label={$ui(label)}
              aria-pressed={viewMode === mode}
              className={`flex size-8 cursor-pointer items-center justify-center rounded ${
                viewMode === mode ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent"
              }`}
            >
              <Icon className="size-4" aria-hidden="true" />
            </button>
          ))}
        </div>
        {onRefresh && <IconButton label={$ui("Refresh")} icon={ArrowPathIcon} onClick={onRefresh} />}
        {viewMode === "tree" && (
          <>
            <IconButton label={$ui("Expand All")} icon={ArrowsPointingOutIcon} onClick={onExpandAll} />
            <IconButton label={$ui("Collapse All")} icon={ArrowsPointingInIcon} onClick={onCollapseAll} />
          </>
        )}
        <OrgChartExportMenu employees={employees} branchName={branchName} />
      </div>
    </div>
  );
});

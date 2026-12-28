import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { MagnifyingGlassIcon, MagnifyingGlassMinusIcon, MagnifyingGlassPlusIcon } from "@heroicons/react/24/outline";

interface OrgChartFilterBarProps {
  searchTerm: string;
  setSearchTerm: (q: string) => void;
  deptFilter: string;
  setDeptFilter: (d: string) => void;
  departments: string[];
  /** Tree-only controls are shown when provided. 0 levels means all. */
  tree?: {
    depth: number;
    onDepthChange: (levels: number) => void;
    zoom: number;
    onZoomChange: (percent: number) => void;
  };
}

export const MIN_ZOOM = 50;
export const MAX_ZOOM = 150;
const ZOOM_STEP = 10;

const FIELD =
  "h-9 rounded-md border border-border bg-card text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary";
const ZOOM_BUTTON =
  "flex h-full cursor-pointer items-center justify-center px-2.5 hover:bg-accent disabled:cursor-default disabled:opacity-40";

export const OrgChartFilterBar = memo(function OrgChartFilterBar({
  searchTerm,
  setSearchTerm,
  deptFilter,
  setDeptFilter,
  departments,
  tree,
}: OrgChartFilterBarProps) {
  const $ui = useAppUiText();

  return (
    <div className="mb-4 flex flex-col gap-3 rounded-lg border border-border bg-card p-3 sm:flex-row sm:flex-wrap sm:items-center">
      <div className="relative min-w-52 flex-1">
        <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <input
          type="text"
          aria-label={$ui("Search employee by name, job role, or department...")}
          placeholder={$ui("Search employee by name, job role, or department...")}
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          className={`${FIELD} w-full pl-9 pr-3`}
        />
      </div>

      <select
        aria-label={$ui("Department")}
        value={deptFilter}
        onChange={(event) => setDeptFilter(event.target.value)}
        className={`${FIELD} cursor-pointer px-3 sm:w-52`}
      >
        <option value="">{$ui("All Departments")}</option>
        {departments.map((department) => (
          <option key={department} value={department}>{department}</option>
        ))}
      </select>

      {tree && (
        <>
          <select
            aria-label={$ui("Depth")}
            value={tree.depth}
            onChange={(event) => tree.onDepthChange(Number(event.target.value))}
            className={`${FIELD} cursor-pointer px-3 sm:w-44`}
          >
            {[1, 2, 3, 4, 5].map((levels) => (
              <option key={levels} value={levels}>{$ui("Depth: {{value0}} levels", { value0: levels })}</option>
            ))}
            <option value={0}>{$ui("Depth: all levels")}</option>
          </select>

          <div className="flex h-9 items-center self-start overflow-hidden rounded-md border border-border sm:ml-auto sm:self-auto">
            <button type="button" className={ZOOM_BUTTON} aria-label={$ui("Zoom out")} disabled={tree.zoom <= MIN_ZOOM} onClick={() => tree.onZoomChange(tree.zoom - ZOOM_STEP)}>
              <MagnifyingGlassMinusIcon className="size-4" aria-hidden="true" />
            </button>
            <button type="button" className={`${ZOOM_BUTTON} min-w-14 border-x border-border text-xs tabular-nums`} title={$ui("Reset zoom")} onClick={() => tree.onZoomChange(100)}>
              {tree.zoom}%
            </button>
            <button type="button" className={ZOOM_BUTTON} aria-label={$ui("Zoom in")} disabled={tree.zoom >= MAX_ZOOM} onClick={() => tree.onZoomChange(tree.zoom + ZOOM_STEP)}>
              <MagnifyingGlassPlusIcon className="size-4" aria-hidden="true" />
            </button>
          </div>
        </>
      )}
    </div>
  );
});

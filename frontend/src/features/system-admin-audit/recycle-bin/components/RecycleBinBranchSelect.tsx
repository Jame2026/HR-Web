import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface RecycleBinBranchSelectProps {
  value: string;
  allValue: string;
  branches: ReadonlyArray<{ id: string; name: string }>;
  onChange: (branchId: string) => void;
}

/** Which BU's deleted records to list; only shown to admins who can see every branch. */
export const RecycleBinBranchSelect = memo(function RecycleBinBranchSelect({
  value, allValue, branches, onChange,
}: RecycleBinBranchSelectProps) {
  const $ui = useAppUiText();
  return (
    <label className="relative inline-flex shrink-0 items-center">
      <span className="sr-only">{$ui("Business unit")}</span>
      <i className="ri-building-line pointer-events-none absolute left-2.5 text-sm text-muted-foreground" aria-hidden="true" />
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-8 max-w-[260px] cursor-pointer appearance-none truncate rounded-lg border border-border bg-white py-1 pl-8 pr-8 text-xs font-semibold text-foreground shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <option value={allValue}>{$ui("All BU")}</option>
        {branches.map((branch) => (
          <option key={branch.id} value={branch.id}>{branch.name}</option>
        ))}
      </select>
      <i className="ri-arrow-down-s-line pointer-events-none absolute right-2 text-sm text-muted-foreground" aria-hidden="true" />
    </label>
  );
});
